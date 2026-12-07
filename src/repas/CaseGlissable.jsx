import { useDraggable, useDroppable } from '@dnd-kit/core'
import CaseRepas from './CaseRepas'

/**
 * Repas de la grille branché sur le glisser-déposer : toujours une cible, et
 * attrapable par un appui long dès qu'il a quelque chose (plats ou dehors).
 */
const CaseGlissable = ({ id, attrapable, glisse, ...props }) => {
  const { setNodeRef: refCible, isOver } = useDroppable({ id })
  const { setNodeRef: refSource, attributes, listeners, isDragging } = useDraggable({ id, disabled: !attrapable })
  const refCase = (el) => {
    refCible(el)
    refSource(el)
  }
  const vide = !props.lignes.length && !props.dehors
  const survol = glisse && isOver && !isDragging ? (vide ? 'deplacer' : 'echanger') : null
  return (
    <CaseRepas
      {...props}
      {...attributes}
      {...listeners}
      // Le bouton garde son rôle et son nom ; dnd-kit ajoute seulement la description.
      role={undefined}
      tabIndex={undefined}
      refCase={refCase}
      source={props.source || isDragging}
      survol={survol}
    />
  )
}

export default CaseGlissable
