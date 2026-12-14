import { space } from '../../../../styles/tokens'
import Boite from '../../../../ui/Boite'

/** Groupe d'Option empilées à 8 px, nommé pour le lecteur d'écran. */
const Groupe = ({ label, children }) => (
  <Boite role="group" aria-label={label} sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
    {children}
  </Boite>
)

export default Groupe
