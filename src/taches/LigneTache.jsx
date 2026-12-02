import { Box, ButtonBase, Typography } from '@mui/material'
import { DURATION, transition } from '../styles/motion'
import { focusContourInterieur, sansMouvement } from '../ui/appui'
import { Epingle } from '../ui/Icones'
import CaseTache from './CaseTache'
import Points from './Points'
import { DUREE_APPUI } from './useGlisser'
import { pointsDe, sousLigne } from './jours'

/**
 * Ligne d'une tâche : case à gauche, puis titre, sous-ligne et effort. Toucher ouvre
 * la tâche ; rester appuyé 250 ms grise le fond peu à peu, puis la ligne se soulève
 * et se glisse sur un autre jour (poignées de useGlisser).
 * - enAppui : fond qui grise ; souleve : la ligne reste en place, estompée.
 */
const LigneTache = ({ tache, premiere, enAppui, souleve, poignees, onCocher, onOuvrir }) => {
  const faite = tache.status === 'done'
  const sous = faite ? 'Faite' : sousLigne(tache)
  return (
    <Box data-flip={tache.id} sx={{
      display: 'flex', alignItems: 'center', minHeight: '60px',
      borderTop: premiere ? 'none' : '1px solid', borderColor: 'line',
      opacity: souleve ? 0.35 : 1,
    }}>
      <CaseTache faite={faite} onClick={onCocher} sx={{ ml: '2px' }} />
      <ButtonBase
        {...poignees}
        onClick={onOuvrir}
        sx={{
          flex: 1, minWidth: 0, alignSelf: 'stretch',
          display: 'flex', alignItems: 'center', gap: '12px', justifyContent: 'flex-start',
          pl: '4px', pr: '16px', textAlign: 'left', borderRadius: '14px',
          userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none',
          // Appui long : le fond grise sur toute la durée de l'appui, puis s'efface vite.
          bgcolor: enAppui ? 'chip' : 'transparent',
          transition: enAppui ? `background-color ${DUREE_APPUI}ms linear` : 'background-color 120ms linear',
          '&::after': { display: 'none' },
          ...focusContourInterieur,
        }}
      >
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px', py: '8px' }}>
          <Typography
            variant="corps-fort"
            // Le trait et le gris arrivent en fondu : le trait est toujours là, transparent.
            sx={{
              color: faite ? 'muted' : 'ink',
              textDecorationLine: 'line-through',
              textDecorationColor: faite ? 'currentColor' : 'transparent',
              transition: transition(['color', 'text-decoration-color'], DURATION.fade),
              ...sansMouvement(),
            }}
          >
            {tache.title}
          </Typography>
          {sous && <Typography variant="secondaire" sx={{ color: 'muted' }}>{sous}</Typography>}
        </Box>
        {tache.fixed && !faite && (
          <Box component="span" sx={{ color: 'muted', display: 'flex' }}>
            <Epingle taille={16} titre="Jour fixe" />
          </Box>
        )}
        <Points points={pointsDe(tache)} attenue={faite} />
      </ButtonBase>
    </Box>
  )
}

export default LigneTache
