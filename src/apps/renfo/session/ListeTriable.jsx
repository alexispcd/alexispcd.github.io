import { useRef, useState } from 'react'
import { DndContext, DragOverlay, closestCenter } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { EASE } from '../../../styles/motion'
import { radius, space } from '../../../styles/tokens'
import {
  animationRetour, OMBRE_SOULEVEE, soulever, TRANSFORM_SOULEVE, useCapteursGlisser,
} from '../../../ui/glisser'
import { useReduireAnimations } from '../../../ui/useReduireAnimations'
import LigneExerciceTriable from './LigneExerciceTriable'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

// Le toucher qui termine un glisser n'ouvre pas la fiche.
const GARDE_CLIC = 300

/**
 * Exercices d'un bloc de Modifier, réordonnés au glisser (dnd-kit, réglages communs de
 * src/ui/glisser.js : appui long de 280 ms, copie soulevée, retour en 220 ms). Le glisser
 * reste dans le bloc.
 * - lignes : [{ id, nom, dose }] dans l'ordre ; onOuvrir(id) : la fiche ;
 *   onDeplacer(de, vers) : nouvel ordre.
 */
const ListeTriable = ({ lignes, onOuvrir, onDeplacer }) => {
  const capteurs = useCapteursGlisser()
  const reduire = useReduireAnimations()
  const [actif, setActif] = useState(null)
  const fin = useRef(0)
  const ids = lignes.map((l) => l.id)
  const nomDe = (id) => lignes.find((l) => l.id === id)?.nom ?? ''
  const glissee = actif ? lignes.find((l) => l.id === actif) : null

  const terminer = () => {
    fin.current = Date.now()
    setActif(null)
  }

  return (
    <DndContext
      sensors={capteurs}
      collisionDetection={closestCenter}
      autoScroll={{ threshold: { x: 0, y: 0.15 }, acceleration: 12 }}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `${nomDe(active.id)} attrapé.`,
          onDragOver: ({ active, over }) => (over ? `${nomDe(active.id)} à la place de ${nomDe(over.id)}.` : ''),
          onDragEnd: ({ active, over }) => (over ? `${nomDe(active.id)} posé.` : `${nomDe(active.id)} reposé à sa place.`),
          onDragCancel: () => 'Déplacement annulé.',
        },
        screenReaderInstructions: {
          draggable: 'Appui long pour attraper cet exercice, puis glisse-le à une autre place du bloc.',
        },
      }}
      onDragStart={({ active }) => setActif(active.id)}
      onDragEnd={({ active, over }) => {
        terminer()
        if (over && active.id !== over.id) onDeplacer(ids.indexOf(active.id), ids.indexOf(over.id))
      }}
      onDragCancel={terminer}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {lignes.map((l) => (
          <LigneExerciceTriable
            key={l.id}
            id={l.id}
            nom={l.nom}
            dose={l.dose}
            onClick={() => {
              if (Date.now() - fin.current < GARDE_CLIC) return
              onOuvrir(l.id)
            }}
          />
        ))}
      </SortableContext>
      <DragOverlay dropAnimation={animationRetour(!reduire)} zIndex={1150}>
        {glissee && (
          <Boite sx={{
            height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center',
            gap: space[2], px: space[12], bgcolor: 'surface', borderRadius: radius.inner, color: 'ink',
            transform: TRANSFORM_SOULEVE, boxShadow: OMBRE_SOULEVEE,
            animation: reduire ? 'none' : `${soulever} 180ms ${EASE}`,
          }}>
            <Texte variant="corps-fort" component="span">{glissee.nom}</Texte>
            <Texte variant="secondaire" component="span" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{glissee.dose}</Texte>
          </Boite>
        )}
      </DragOverlay>
    </DndContext>
  )
}

export default ListeTriable
