import { Box, ButtonBase } from '@mui/material'
import { Coche } from '../ui/Icones'
import { focusContour } from '../ui/appui'

const Rond = ({ faite }) => (
  <Box component="span" sx={{
    width: '22px', height: '22px', borderRadius: '999px', boxSizing: 'border-box',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    ...(faite ? { bgcolor: 'ink', color: 'on-ink' } : { border: '2px solid', borderColor: 'ink' }),
  }}>
    {faite && <Coche taille={14} strokeWidth="3" />}
  </Box>
)

/**
 * Case ronde d'une tâche, zone de 44 px : cocher ou rouvrir.
 * - decor : simple dessin, dans une ligne qui est elle-même le bouton (étapes).
 */
const CaseTache = ({ faite, onClick, decor = false, sx }) => (decor ? (
  <Box component="span" aria-hidden sx={{ width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', ...sx }}>
    <Rond faite={faite} />
  </Box>
) : (
  <ButtonBase
    onClick={onClick}
    aria-label={faite ? 'Rouvrir la tâche' : 'Marquer comme faite'}
    aria-pressed={faite}
    sx={{ width: '44px', height: '44px', borderRadius: '999px', flex: 'none', ...focusContour, ...sx }}
  >
    <Rond faite={faite} />
  </ButtonBase>
))

export default CaseTache
