import { Box, ButtonBase, Typography } from '@mui/material'
import { DOUX, transitionDouce } from '../styles/motion'
import { focusContourInterieur, sansMouvement } from '../ui/appui'
import { Epingle } from '../ui/Icones'
import CaseTache from './CaseTache'
import Points from './Points'
import { DUREE_APPUI } from './useGlisser'
import { pointsDe, sousLigne } from './jours'

// Trait du titre barré : tiré de gauche à droite, ligne par ligne.
const DUREE_TRAIT = 420

/**
 * Ligne d'une tâche : case à gauche, puis titre, sous-ligne et effort. Toucher ouvre
 * sa feuille d'actions ; rester appuyé 250 ms grise le fond peu à peu, puis la ligne
 * se soulève et se glisse sur un autre jour (poignées de useGlisser).
 * - faite : état affiché, qui peut devancer la tâche (cochée, pas encore descendue).
 * - enAppui : fond qui grise ; souleve : la ligne reste en place, estompée.
 */
const LigneTache = ({ tache, faite, premiere, enAppui, souleve, poignees, onCocher, onOuvrir }) => {
  // Sous-ligne de l'état réel : rien ne change de hauteur pendant que la ligne se barre
  // ou se débarre, seulement quand elle change de place.
  const sous = sousLigne(tache)
  return (
    <Box data-flip={tache.id} data-flip-hauteur={tache.id} data-ligne={tache.id} sx={{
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
          <Typography variant="corps-fort" sx={{ color: faite ? 'muted' : 'ink', transition: transitionDouce('color', DOUX.fondu), ...sansMouvement() }}>
            {/* Trait dessiné par un fond d'une ligne de haut, qui s'allonge sur chaque ligne du titre. */}
            <Box component="span" sx={{
              backgroundImage: 'linear-gradient(currentColor, currentColor)',
              backgroundRepeat: 'no-repeat',
              backgroundPosition: '0 56%',
              backgroundSize: faite ? '100% 1.5px' : '0% 1.5px',
              boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone',
              transition: transitionDouce('background-size', faite ? DUREE_TRAIT : DOUX.fermeture),
              ...sansMouvement(),
            }}>
              {tache.title}
            </Box>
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
