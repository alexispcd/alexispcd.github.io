import { useRef, useState } from 'react'
import { focusContour, zoneElargie } from '../ui/appui'
import { useReduireAnimations } from '../ui/useReduireAnimations'
import { space } from '../styles/tokens'
import { EASE, RESSORT } from '../styles/motion'
import { decalage, largeurPour, ouvreApres, partsBulles } from './balayage'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'

// Ressort du réglage « Retour en place », allongé pour un geste plus ample.
const DUREE_RESSORT = 480
const DUREE_SORTIE = 220
const DUREE_REPLI = 260
/** Durée totale de l'effacement d'une ligne supprimée. */
export const DUREE_SUPPRESSION = DUREE_SORTIE + DUREE_REPLI - 60

const styleBulle = (part, enDirect, delai, sansAnim) => ({
  width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
  opacity: part, transform: `scale(${0.35 + 0.65 * part})`,
  transition: enDirect || sansAnim
    ? 'none'
    : `transform ${DUREE_RESSORT}ms ${RESSORT} ${delai}ms, opacity 180ms ${EASE} ${delai}ms`,
  ...focusContour,
  ...zoneElargie('2px'),
})

/**
 * Ligne qu'on glisse vers la gauche pour révéler des bulles d'action (articles de
 * Courses, plats). `bulles` : `[{ label, icone, onClick, plein, href }]` de gauche à
 * droite ; la dernière, au bord, sort la première (`plein` : fond ink, sinon chip ;
 * `href` : lien ouvert dans un autre onglet). Elles grossissent en suivant le doigt ;
 * lâchée, la ligne se cale ouverte ou fermée avec un léger ressort, et freine comme un
 * élastique au-delà de l'ouverture. Une seule ligne ouverte à la fois (`ouverte`,
 * `onOuvrir(bool)`, tenus par la liste). `sortante` : supprimée, la ligne file vers la
 * gauche puis se replie. `children(garde)` : le contenu touchable ; `garde(fn)` ignore
 * le clic qui termine un glissement.
 */
const LigneBalayable = ({ bulles, ouverte, onOuvrir, sortante = false, children }) => {
  const sansAnim = useReduireAnimations()
  // Décalage pendant le glissement (null hors glissement).
  const [enCours, setEnCours] = useState(null)
  const depart = useRef(null)
  const finGlisser = useRef(-Infinity)

  const n = bulles.length
  const largeur = largeurPour(n)
  const v = enCours ?? (ouverte ? -largeur : 0)
  const parts = partsBulles(sortante ? 0 : v, n, largeur)
  const enDirect = enCours != null

  const ecouteurs = {
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      depart.current = { x: e.clientX, y: e.clientY, base: ouverte ? -largeur : 0, glisse: false }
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
      setEnCours(decalage(d.base, dx, largeur))
    },
    onPointerUp: (e) => {
      const d = depart.current
      depart.current = null
      if (!d?.glisse) return
      finGlisser.current = e.timeStamp
      onOuvrir(ouvreApres(enCours ?? d.base, largeur))
      setEnCours(null)
    },
    onPointerCancel: () => {
      depart.current = null
      setEnCours(null)
    },
  }

  // Horodatages des événements (même origine pour le relâcher et le clic).
  const garde = (fn) => (e) => {
    if (e.timeStamp - finGlisser.current < 350) return
    fn(e)
  }

  return (
    <Boite sx={{
      // Fond de la page derrière la ligne : la zone des bulles se détache de la ligne.
      position: 'relative', overflow: 'hidden', borderTop: '1px solid', borderColor: 'line', bgcolor: 'bg',
      maxHeight: sortante ? 0 : 160, opacity: sortante ? 0 : 1,
      transition: sansAnim ? 'none' : `max-height ${DUREE_REPLI}ms ${EASE} 140ms, opacity 200ms ${EASE} 140ms`,
    }}>
      <Boite sx={{
        position: 'absolute', top: 0, bottom: 0, right: 0, width: largeur, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: space[8], pr: space[12],
      }}>
        {bulles.map(({ label, icone, onClick, plein, href }, i) => {
          const k = n - 1 - i
          const lien = href ? { component: 'a', href, target: '_blank', rel: 'noopener' } : {}
          return (
            <Appuyable
              key={label}
              aria-label={label}
              {...lien}
              onClick={onClick}
              onFocus={() => onOuvrir(true)}
              sx={{
                ...styleBulle(parts[k], enDirect, 40 * k, sansAnim),
                bgcolor: plein ? 'ink' : 'chip', color: plein ? 'on-ink' : 'ink',
              }}
            >
              {icone}
            </Appuyable>
          )
        })}
      </Boite>
      <Boite
        {...ecouteurs}
        sx={{
          position: 'relative', bgcolor: 'surface', touchAction: 'pan-y',
          transform: sortante ? 'translateX(-100%)' : `translateX(${v}px)`,
          transition: enDirect || sansAnim
            ? 'none'
            : sortante ? `transform ${DUREE_SORTIE}ms ${EASE}` : `transform ${DUREE_RESSORT}ms ${RESSORT}`,
        }}
      >
        {children(garde)}
      </Boite>
    </Boite>
  )
}

export default LigneBalayable
