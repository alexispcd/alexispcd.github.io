import { size, space } from '../../../styles/tokens'
import BoutonIcone from '../../../ui/BoutonIcone'
import { TroisPoints } from '../../../ui/Icones'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

/**
 * En-tête du player : titre de la séance, temps écoulé dessous, trois points à droite
 * (son, plan, quitter). `children` se pose entre les deux (la progression en paysage).
 * Sans `onMenu`, pas de trois points.
 */
const EnTetePlayer = ({ titre, temps, onMenu, children }) => (
  <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[16], minHeight: size.cible, flexShrink: 0 }}>
    <Boite sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: children ? '0 1 auto' : '1 1 auto' }}>
      <Texte variant="corps-fort" noWrap>{titre}</Texte>
      {temps && (
        <Texte variant="legende" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{temps}</Texte>
      )}
    </Boite>
    {children && <Boite sx={{ flex: '1 1 0', minWidth: 0 }}>{children}</Boite>}
    {onMenu && (
      <BoutonIcone label="Son, plan, quitter" onClick={onMenu} sx={{ mr: '-10px' }}>
        <TroisPoints taille={22} />
      </BoutonIcone>
    )}
  </Boite>
)

export default EnTetePlayer
