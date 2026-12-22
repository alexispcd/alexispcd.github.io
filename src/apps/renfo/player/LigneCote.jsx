import { textStyles } from '../../../styles/tokens'
import { libelleCote } from './labels'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

/** Côté travaillé sous le chiffre : « Gauche » en titre-section, «, 1 / 2 » en muted. Rien sur les deux côtés. */
const LigneCote = ({ side }) => {
  const libelle = libelleCote(side)
  if (!libelle) return null
  return (
    <Texte component="span" sx={{ ...textStyles['titre-section'], fontVariantNumeric: 'tabular-nums' }}>
      {libelle.cote}
      <Boite component="span" sx={{ color: 'muted', fontWeight: 600 }}>{`, ${libelle.rang}`}</Boite>
    </Texte>
  )
}

export default LigneCote
