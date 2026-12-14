import { useRef, useState } from 'react'
import { DndContext, DragOverlay } from '@dnd-kit/core'
import { radius, space } from '../styles/tokens'
import { EASE } from '../styles/motion'
import { OMBRE_SOULEVEE, TRANSFORM_SOULEVE, animationRetour, soulever, useCapteursGlisser } from '../ui/glisser'
import { useReduireAnimations } from '../ui/useReduireAnimations'
import CaseGlissable from './CaseGlissable'
import CasePlacement from './CasePlacement'
import { HAUTEUR_CASE, LignesRepas } from './CaseRepas'
import { JOURS_PASSES, MOMENTS, cle, libelleJour, libelleRepas } from './menus'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'

const ECART = 5
// Colonne des jours assez large pour « Mer 16 » dans sa pastille, sur une ligne.
const COLONNES = '60px minmax(0,1fr) minmax(0,1fr)'
const ECLAIR_MS = 700

const lignesDe = (creneau) => (creneau?.parts ?? []).map((p) => ({
  id: p.id, nom: p.nom, portions: p.portions, congele: p.source === 'freezer',
}))

const nomDe = (index, c) => {
  const noms = (index[c]?.parts ?? []).map((p) => p.nom)
  return noms.length ? noms.join(', ') : 'Dehors'
}

/**
 * Grille des repas (midi et soir, 3 jours passés puis 14 à venir), qui défile seule.
 * Appui long sur un repas rempli ou dehors, puis glisser : posé sur un repas vide il
 * s'y déplace, sur un repas rempli les deux s'échangent. La copie soulevée suit le
 * doigt, la grille défile près des bords, et les deux repas s'entourent un instant
 * au dépôt. Un repas lâché hors de la grille revient à sa place. Un repas changé par
 * l'autre membre du foyer s'entoure de la même façon.
 * Mode placement (`placement`) : plus de glisser, chaque repas à venir qui a de la
 * place reçoit des parts du plat choisi par − et + (`CasePlacement`).
 */
const GrilleMenus = ({ jours, index, jour, deplacement, placement, surbrillance = {}, espace, refDefiler, onToucher, onDeplacer }) => {
  const reduire = useReduireAnimations()
  const [glisse, setGlisse] = useState(null)
  const [eclairs, setEclairs] = useState([])
  // Retour de la copie à sa place : seulement quand le repas ne change pas de place.
  const [retour, setRetour] = useState(true)
  // Vrai juste après un glisser : le toucher qui le termine ne doit pas ouvrir le repas.
  const juste = useRef(false)
  const bloquerClic = () => {
    juste.current = true
    setTimeout(() => { juste.current = false }, 400)
  }

  const sensors = useCapteursGlisser()

  const debut = ({ active }) => {
    setGlisse(active.id)
    setRetour(true)
  }
  const fin = ({ active, over }) => {
    bloquerClic()
    setGlisse(null)
    if (!over || over.id === active.id) return
    setRetour(false)
    onDeplacer(active.id, over.id)
    setEclairs([active.id, over.id])
    setTimeout(() => setEclairs([]), ECLAIR_MS)
  }
  const annuler = () => {
    bloquerClic()
    setGlisse(null)
  }
  const toucher = (c) => {
    if (!juste.current) onToucher(c)
  }

  const annonces = {
    onDragStart: ({ active }) => `${libelleRepas(active.id)} attrapé : ${nomDe(index, active.id)}.`,
    onDragOver: ({ over }) => (over ? `Au-dessus de ${libelleRepas(over.id)}.` : 'Hors de la grille.'),
    onDragEnd: ({ active, over }) => (over && over.id !== active.id
      ? `${nomDe(index, active.id)} déplacé à ${libelleRepas(over.id)}.`
      : 'Repas reposé à sa place.'),
    onDragCancel: () => 'Déplacement annulé.',
  }

  return (
    <DndContext
      sensors={sensors}
      autoScroll={{ threshold: { x: 0, y: 0.15 }, acceleration: 12 }}
      accessibility={{
        announcements: annonces,
        screenReaderInstructions: {
          draggable: 'Appui long pour attraper ce repas, puis glisse-le sur un autre repas pour le déplacer ou les échanger.',
        },
      }}
      onDragStart={debut}
      onDragEnd={fin}
      onDragCancel={annuler}
    >
      <Boite ref={refDefiler} sx={{ height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', pb: espace }}>
        {/* La carte défile avec la grille et finit au-dessus de la barre d'onglets. */}
        <Boite sx={{ bgcolor: 'surface', borderRadius: radius.card, px: space[12], pb: space[12] }}>
        <Boite sx={{
          position: 'sticky', top: 0, zIndex: 1, bgcolor: 'surface', display: 'grid', gridTemplateColumns: COLONNES,
          gap: `${ECART}px`, pt: space[12], pb: `${ECART}px`,
        }}>
          <span />
          <Texte variant="etiquette" sx={{ color: 'muted' }}>Midi</Texte>
          <Texte variant="etiquette" sx={{ color: 'muted' }}>Soir</Texte>
        </Boite>
        <Boite sx={{ display: 'grid', gridTemplateColumns: COLONNES, gap: `${ECART}px`, alignItems: 'center' }}>
          {jours.map((j, i) => {
            const passe = i < JOURS_PASSES
            return (
              <Boite key={j} sx={{ display: 'contents' }}>
                <Texte variant="legende" sx={{ fontWeight: 700, color: passe ? 'muted' : 'ink', opacity: passe ? 0.45 : 1 }}>
                  <Boite
                    component="span"
                    sx={{ display: 'inline-block', whiteSpace: 'nowrap', ...(j === jour ? { px: '6px', py: '2px', borderRadius: '8px', bgcolor: 'ink', color: 'on-ink' } : {}) }}
                  >
                    {libelleJour(j)}
                  </Boite>
                </Texte>
                {MOMENTS.map((m) => {
                  const c = cle(j, m)
                  const creneau = index[c]
                  const lignes = lignesDe(creneau)
                  const dehors = Boolean(creneau?.eaten_out)
                  if (placement) {
                    return (
                      <Boite key={c} sx={{ minWidth: 0 }}>
                        <CasePlacement
                          libelle={libelleRepas(c)}
                          parts={placement.alloc[c] ?? 0}
                          ouvert={placement.ouvert(c)}
                          plusPossible={placement.plusPossible(c)}
                          lignes={lignes}
                          dehors={dehors}
                          onPlus={() => placement.onPlus(c)}
                          onMoins={() => placement.onMoins(c)}
                        />
                      </Boite>
                    )
                  }
                  return (
                    <Boite key={c} sx={{ minWidth: 0, opacity: passe && glisse !== c ? 0.45 : 1 }}>
                      <CaseGlissable
                        id={c}
                        attrapable={!deplacement && (lignes.length > 0 || dehors)}
                        glisse={glisse}
                        libelle={`${libelleRepas(c)}${lignes.length ? ` : ${lignes.map((l) => l.nom).join(', ')}` : dehors ? ' : dehors' : ', vide'}`}
                        lignes={lignes}
                        dehors={dehors}
                        cible={Boolean(deplacement) && deplacement !== c}
                        source={deplacement === c}
                        eclair={eclairs.includes(c) || Boolean(creneau && surbrillance[`creneau:${creneau.id}`])}
                        onClick={() => toucher(c)}
                      />
                    </Boite>
                  )
                })}
              </Boite>
            )
          })}
        </Boite>
        </Boite>
      </Boite>
      <DragOverlay
        dropAnimation={animationRetour(retour && !reduire)}
        zIndex={1150}
      >
        {glisse && (
          <Boite sx={{
            height: HAUTEUR_CASE, borderRadius: radius.inner, px: space[8], py: space[4], bgcolor: 'surface', color: 'ink',
            display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '1px', textAlign: 'left',
            transform: TRANSFORM_SOULEVE,
            boxShadow: OMBRE_SOULEVEE,
            animation: reduire ? 'none' : `${soulever} 180ms ${EASE}`,
          }}>
            <LignesRepas lignes={lignesDe(index[glisse])} dehors={Boolean(index[glisse]?.eaten_out)} />
          </Boite>
        )}
      </DragOverlay>
    </DndContext>
  )
}

export default GrilleMenus
