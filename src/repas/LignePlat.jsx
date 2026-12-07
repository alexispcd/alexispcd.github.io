import { Box, ButtonBase, Typography } from '@mui/material'
import BoutonIcone from '../ui/BoutonIcone'
import { Flocon, LienExterne, Plus } from '../ui/Icones'
import { appuiLigne, focusContour, focusContourInterieur } from '../ui/appui'
import { radius, size, space, textStyles } from '../styles/tokens'
import { styleSurbrillance } from './surbrillance'

/**
 * Un plat dans la liste : nom et dernière fois (toucher ouvre la fiche), bouton Jow
 * s'il a un lien, bouton + pour l'ajouter à cuisiner. Le stock du congélateur est un
 * badge noir (flocon et nombre de parts) au coin du +. `allume` : changé par l'autre
 * membre du foyer, le fond s'allume un instant.
 */
const LignePlat = ({ plat, sousLigne, stock, allume, onOuvrir, onCuisiner }) => (
  <Box
    data-ligne
    sx={{
      display: 'flex', alignItems: 'center', gap: space[4], minHeight: 64, pr: space[12],
      '& + &': { borderTop: '1px solid', borderColor: 'line' },
      ...styleSurbrillance(allume),
    }}
  >
    <ButtonBase
      onClick={onOuvrir}
      sx={{
        flex: 1, minWidth: 0, alignSelf: 'stretch', flexDirection: 'column', alignItems: 'flex-start',
        justifyContent: 'center', gap: '2px', pl: space[16], py: '10px', textAlign: 'left',
        ...appuiLigne, ...focusContourInterieur,
      }}
    >
      <Typography variant="corps-fort" sx={{ maxWidth: '100%' }} noWrap>{plat.name}</Typography>
      <Typography variant="secondaire" sx={{ color: 'muted' }}>{sousLigne}</Typography>
    </ButtonBase>
    {plat.jow_url && (
      <BoutonIcone label={`Ouvrir ${plat.name} dans Jow`} component="a" href={plat.jow_url} target="_blank" rel="noopener">
        <LienExterne />
      </BoutonIcone>
    )}
    <Box sx={{ position: 'relative', flexShrink: 0 }}>
      <ButtonBase
        aria-label={`Cuisiner ${plat.name}`}
        onClick={onCuisiner}
        sx={{ width: size.cible, height: size.cible, borderRadius: radius.pill, bgcolor: 'chip', color: 'ink', ...focusContour }}
      >
        <Plus taille={20} />
      </ButtonBase>
      {stock > 0 && (
        <Box
          aria-label={`${stock} au congélateur`}
          sx={{
            position: 'absolute', top: -6, right: -8, height: 20, px: '5px', borderRadius: radius.pill,
            bgcolor: 'ink', color: 'on-ink', display: 'flex', alignItems: 'center', gap: '2px',
            ...textStyles.legende, fontSize: 11, fontWeight: 700, pointerEvents: 'none',
          }}
        >
          <Flocon taille={12} />
          {stock}
        </Box>
      )}
    </Box>
  </Box>
)

export default LignePlat
