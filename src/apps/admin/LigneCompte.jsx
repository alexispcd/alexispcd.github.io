import LigneSaisie from '../../ui/LigneSaisie'
import Pastille from '../../ui/Pastille'
import { etiquetteLigne } from './comptes'

/** Ligne d'un compte : l'e-mail, une étiquette d'état seulement quand il y a lieu, le chevron. */
const LigneCompte = ({ compte, moi, disabled, onClick }) => {
  const etiquette = etiquetteLigne(compte, moi)
  return (
    <LigneSaisie
      type="choix"
      libelle={compte.email ?? compte.id}
      droite={etiquette ? <Pastille variante={etiquette === 'Toi' ? 'pleine' : 'contour'}>{etiquette}</Pastille> : null}
      disabled={disabled}
      onClick={onClick}
      sx={{ '& .MuiTypography-root:first-of-type': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }}
    />
  )
}

export default LigneCompte
