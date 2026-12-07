import { useRef, useState } from 'react'
import { Box, ButtonBase } from '@mui/material'
import { appuiLigne, focusContour, focusContourInterieur } from '../ui/appui'
import { Corbeille, Crayon } from '../ui/Icones'
import { useReduireAnimations } from '../ui/useReduireAnimations'
import { space, textStyles } from '../styles/tokens'
import { DURATION, EASE, RESSORT } from '../styles/motion'
import { texteQuantite } from './courses'
import { styleSurbrillance } from './surbrillance'
import { LARGEUR, bulles, decalage, ouvreApres } from './balayage'

const anim = (proprietes, delai = 0) => ({
  transition: proprietes.map((p) => `${p} 220ms ${EASE} ${delai}ms`).join(', '),
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
})

// Ressort du réglage « Retour en place », allongé pour un geste plus ample.
const DUREE_RESSORT = 480
const DUREE_SORTIE = 220
const DUREE_REPLI = 260
/** Durée totale de l'effacement d'un article supprimé, lue par Courses. */
export const DUREE_SUPPRESSION = DUREE_SORTIE + DUREE_REPLI - 60

const styleBulle = (part, enDirect, delai, sansAnim) => ({
  width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
  opacity: part, transform: `scale(${0.35 + 0.65 * part})`,
  transition: enDirect || sansAnim
    ? 'none'
    : `transform ${DUREE_RESSORT}ms ${RESSORT} ${delai}ms, opacity 180ms ${EASE} ${delai}ms`,
  ...focusContour,
})

/**
 * Un article de la liste. Toucher la ligne le coche ou le décoche, sur place : le
 * disque se remplit, la coche se trace, puis le nom se barre de gauche à droite.
 * Glisser vers la gauche révèle deux bulles, Modifier (`onModifier`) et Supprimer
 * (`onSupprimer`) : elles grossissent en suivant le doigt, la corbeille d'abord ;
 * lâchée, la ligne se cale ouverte ou fermée avec un léger ressort, et freine comme
 * un élastique au-delà de l'ouverture. Une seule ligne ouverte à la fois (`ouverte`,
 * `onOuvrir(bool)`, tenus par Courses). `sortante` : supprimée, la ligne file vers
 * la gauche puis se replie. `allume` : changé par l'autre membre du foyer.
 */
const LigneArticle = ({ article, allume, ouverte, sortante, onCocher, onOuvrir, onModifier, onSupprimer }) => {
  const sansAnim = useReduireAnimations()
  // Décalage pendant le glissement (null hors glissement).
  const [enCours, setEnCours] = useState(null)
  const depart = useRef(null)
  const finGlisser = useRef(0)

  const fait = article.checked
  const quantite = texteQuantite(article.quantity, article.unit)
  const v = enCours ?? (ouverte ? -LARGEUR : 0)
  const parts = bulles(sortante ? 0 : v)
  const enDirect = enCours != null

  const ecouteurs = {
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      depart.current = { x: e.clientX, y: e.clientY, base: ouverte ? -LARGEUR : 0, glisse: false }
    },
    onPointerMove: (e) => {
      const d = depart.current
      if (!d) return
      const dx = e.clientX - d.x
      const dy = e.clientY - d.y
      if (!d.glisse) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        // Plutôt vertical : c'est un défilement, la ligne ne bouge pas.
        if (Math.abs(dy) >= Math.abs(dx)) {
          depart.current = null
          return
        }
        d.glisse = true
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* rien à capturer */ }
      }
      setEnCours(decalage(d.base, dx))
    },
    onPointerUp: () => {
      const d = depart.current
      depart.current = null
      if (!d?.glisse) return
      finGlisser.current = Date.now()
      onOuvrir(ouvreApres(enCours ?? d.base))
      setEnCours(null)
    },
    onPointerCancel: () => {
      depart.current = null
      setEnCours(null)
    },
  }

  const toucher = () => {
    // Le clic qui termine un glissement ne coche pas l'article.
    if (Date.now() - finGlisser.current < 350) return
    onCocher()
  }

  return (
    <Box sx={{
      position: 'relative', overflow: 'hidden', borderTop: '1px solid', borderColor: 'line',
      maxHeight: sortante ? 0 : 160, opacity: sortante ? 0 : 1,
      transition: sansAnim ? 'none' : `max-height ${DUREE_REPLI}ms ${EASE} 140ms, opacity 200ms ${EASE} 140ms`,
    }}>
      <Box sx={{
        position: 'absolute', top: 0, bottom: 0, right: 0, width: LARGEUR, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: space[8], pr: space[12],
      }}>
        <ButtonBase
          aria-label={`Modifier ${article.name}`}
          onClick={onModifier}
          onFocus={() => onOuvrir(true)}
          sx={{ ...styleBulle(parts.crayon, enDirect, 40, sansAnim), bgcolor: 'chip', color: 'ink' }}
        >
          <Crayon taille={20} />
        </ButtonBase>
        <ButtonBase
          aria-label={`Supprimer ${article.name}`}
          onClick={onSupprimer}
          onFocus={() => onOuvrir(true)}
          sx={{ ...styleBulle(parts.corbeille, enDirect, 0, sansAnim), bgcolor: 'ink', color: 'on-ink' }}
        >
          <Corbeille taille={20} />
        </ButtonBase>
      </Box>
      <Box
        {...ecouteurs}
        sx={{
          position: 'relative', bgcolor: 'surface', touchAction: 'pan-y',
          transform: sortante ? 'translateX(-100%)' : `translateX(${v}px)`,
          transition: enDirect || sansAnim
            ? 'none'
            : sortante ? `transform ${DUREE_SORTIE}ms ${EASE}` : `transform ${DUREE_RESSORT}ms ${RESSORT}`,
        }}
      >
        <ButtonBase
          role="checkbox"
          aria-checked={fait}
          aria-label={quantite ? `${article.name}, ${quantite}` : article.name}
          onClick={toucher}
          sx={{
            width: '100%', minHeight: 52, px: space[14], gap: space[12], justifyContent: 'flex-start', textAlign: 'left',
            ...appuiLigne, ...focusContourInterieur, ...styleSurbrillance(allume),
          }}
        >
          <Box component="span" aria-hidden sx={{
            position: 'relative', width: 24, height: 24, flexShrink: 0, borderRadius: '50%',
            boxShadow: 'inset 0 0 0 2px var(--ink)',
          }}>
            <Box component="span" sx={{
              position: 'absolute', inset: 0, borderRadius: '50%', bgcolor: 'ink',
              transform: fait ? 'scale(1)' : 'scale(0)', ...anim(['transform']),
            }} />
            <Box component="svg" viewBox="0 0 24 24" sx={{ position: 'absolute', inset: 0, width: 24, height: 24, fill: 'none', stroke: 'var(--on-ink)', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
              <Box component="path" d="M6.5 12.5l3.5 3.5 7.5-8" sx={{
                strokeDasharray: 18, strokeDashoffset: fait ? 0 : 18, ...anim(['stroke-dashoffset'], fait ? 120 : 0),
              }} />
            </Box>
          </Box>
          <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex' }}>
            <Box component="span" sx={{
              ...textStyles['corps-fort'], color: fait ? 'muted' : 'ink',
              backgroundImage: 'linear-gradient(currentColor, currentColor)', backgroundRepeat: 'no-repeat',
              backgroundPosition: '0 55%', backgroundSize: fait ? '100% 2px' : '0% 2px',
              transition: `background-size 220ms ${EASE} ${fait ? 80 : 0}ms, color ${DURATION.fade}ms ${EASE}`,
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
            }}>
              {article.name}
            </Box>
          </Box>
          {quantite && (
            <Box component="span" sx={{ ...textStyles.secondaire, color: 'muted', flexShrink: 0, opacity: fait ? 0.5 : 1, transition: `opacity ${DURATION.fade}ms` }}>
              {quantite}
            </Box>
          )}
        </ButtonBase>
      </Box>
    </Box>
  )
}

export default LigneArticle
