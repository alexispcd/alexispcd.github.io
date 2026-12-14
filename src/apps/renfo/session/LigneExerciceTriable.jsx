import { useSortable } from '@dnd-kit/sortable'
import LigneExercice from './LigneExercice'

/**
 * Ligne d'un exercice de Modifier branchée sur le tri (dnd-kit) : attrapée par un appui
 * long, poussée par les autres. La ligne soulevée reste à sa place du moment, en pointillés.
 */
const LigneExerciceTriable = ({ id, ...props }) => {
  const { setNodeRef, listeners, attributes, transform, transition, isDragging } = useSortable({ id })
  const style = {
    transform: transform ? `translate3d(0, ${Math.round(transform.y)}px, 0)` : undefined,
    transition,
  }
  return (
    <LigneExercice
      {...props}
      fantome={isDragging}
      refLigne={setNodeRef}
      style={style}
      // Le bouton garde son rôle et son nom ; dnd-kit ajoute seulement la description.
      poignees={{ ...listeners, 'aria-describedby': attributes['aria-describedby'] }}
    />
  )
}

export default LigneExerciceTriable
