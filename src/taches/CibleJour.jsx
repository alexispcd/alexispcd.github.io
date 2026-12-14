import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { idJour } from './glisser'
import Boite from '../ui/Boite'

/**
 * Carte d'un jour comme cible du glisser : on peut y poser une tâche même vide, et ses
 * lignes (`ids`, dans l'ordre affiché) se trient entre elles.
 */
const CibleJour = ({ jour, ids, sx, children }) => {
  const { setNodeRef } = useDroppable({ id: idJour(jour) })
  return (
    <SortableContext id={idJour(jour)} items={ids} strategy={verticalListSortingStrategy}>
      <Boite ref={setNodeRef} sx={sx}>{children}</Boite>
    </SortableContext>
  )
}

export default CibleJour
