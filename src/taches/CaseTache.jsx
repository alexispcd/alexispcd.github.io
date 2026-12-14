import { DOUX, transitionDouce } from '../styles/motion'
import { Coche } from '../ui/Icones'
import { focusContour, sansMouvement } from '../ui/appui'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'

/** Rond qui se remplit en fondu ; la coche grossit en arrivant et rapetisse en partant. */
const Rond = ({ faite }) => (
  <Boite component="span" sx={{
    width: '22px', height: '22px', borderRadius: '999px', boxSizing: 'border-box',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    border: '2px solid', borderColor: 'ink', color: 'on-ink',
    bgcolor: faite ? 'ink' : 'transparent',
    transition: transitionDouce('background-color', DOUX.fondu),
    ...sansMouvement(),
  }}>
    <Boite component="span" sx={{
      display: 'flex',
      transform: faite ? 'scale(1)' : 'scale(0)',
      opacity: faite ? 1 : 0,
      transition: transitionDouce(['transform', 'opacity'], faite ? DOUX.ouverture : DOUX.fermeture),
      ...sansMouvement(),
    }}>
      <Coche taille={14} strokeWidth="3" />
    </Boite>
  </Boite>
)

/**
 * Case ronde d'une tâche, zone de 44 px : cocher ou rouvrir.
 * - decor : simple dessin, dans une ligne qui est elle-même le bouton (étapes).
 */
const CaseTache = ({ faite, onClick, decor = false, sx }) => (decor ? (
  <Boite component="span" aria-hidden sx={{ width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', ...sx }}>
    <Rond faite={faite} />
  </Boite>
) : (
  <Appuyable
    onClick={onClick}
    aria-label={faite ? 'Rouvrir la tâche' : 'Marquer comme faite'}
    aria-pressed={faite}
    sx={{ width: '44px', height: '44px', borderRadius: '999px', flex: 'none', ...focusContour, ...sx }}
  >
    <Rond faite={faite} />
  </Appuyable>
))

export default CaseTache
