import Boite from './Boite'
import Texte from './Texte'
import { Alerte } from './Icones'
import { useManqueChamp } from './useManque'

/** Ce qui manque dans le champ `champ` (id), écrit sous lui après un envoi touché trop tôt. */
const ManqueChamp = ({ champ, sx }) => {
  const raison = useManqueChamp(champ)
  if (!raison) return null
  return (
    <Boite component="span" role="alert" sx={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'ink', ...sx }}>
      <Boite component="span" sx={{ display: 'flex', flexShrink: 0 }}><Alerte taille={16} /></Boite>
      <Texte variant="corps-fort" component="span" sx={{ fontSize: '14px', lineHeight: 1.3 }}>{raison}</Texte>
    </Boite>
  )
}

export default ManqueChamp
