import { formatShortDay } from '../../lib/dates'
import { space } from '../../styles/tokens'
import Boite from '../../ui/Boite'
import Texte from '../../ui/Texte'

/** Titre du bloc « Aujourd'hui » et date du jour (« sam 7 nov »), à droite. */
const EnTeteAujourdhui = ({ aujourdhui }) => (
  <Boite sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: space[8] }}>
    <Texte variant="titre-section" component="h2">Aujourd'hui</Texte>
    <Texte variant="legende" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{formatShortDay(aujourdhui)}</Texte>
  </Boite>
)

export default EnTeteAujourdhui
