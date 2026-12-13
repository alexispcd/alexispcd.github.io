import { useSortable } from '@dnd-kit/sortable'
import LigneTache from './LigneTache'

/**
 * Ligne d'une tâche branchée sur le tri (dnd-kit) : attrapable par un appui long si
 * `attrapable` (tâche à faire), et toujours poussée par les autres pour leur faire place.
 * La ligne soulevée reste à sa place du moment, en pointillés.
 */
const LigneTriable = ({ tache, attrapable, ...props }) => {
  const { setNodeRef, listeners, attributes, transform, transition, isDragging } = useSortable({
    id: tache.id,
    disabled: { draggable: !attrapable, droppable: false },
  })
  const style = {
    transform: transform ? `translate3d(${Math.round(transform.x)}px, ${Math.round(transform.y)}px, 0)` : undefined,
    transition,
  }
  return (
    <LigneTache
      {...props}
      tache={tache}
      fantome={isDragging}
      refLigne={setNodeRef}
      style={style}
      // Le bouton garde son rôle et son nom ; dnd-kit ajoute seulement la description.
      poignees={attrapable ? { ...listeners, 'aria-describedby': attributes['aria-describedby'] } : {}}
    />
  )
}

export default LigneTriable
