import { Box, Typography } from '@mui/material'
import { size, space } from '../../../styles/tokens'
import Carte from '../../../ui/Carte'

const numeroSx = { width: '14px', flexShrink: 0, color: 'muted', fontVariantNumeric: 'tabular-nums' }

/**
 * Carte d'un bloc de Modifier (échauffement, superset, retour au calme), tout déplié :
 * en-tête de 44 px (numéro d'un superset, titre, `droite` facultatif), puis le contenu.
 * - idTitre, decritPar : le titre prend le focus quand le bloc manque d'exercices, avec
 *   la phrase qui le dit.
 */
const CarteBloc = ({ numero, titre, droite, idTitre, decritPar, children }) => (
  <Carte sx={{ pt: space[4], pb: space[4] }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: space[12], minHeight: size.cible }}>
      {numero != null && <Typography variant="corps-fort" component="span" sx={numeroSx}>{numero}</Typography>}
      <Typography
        id={idTitre}
        tabIndex={-1}
        aria-describedby={decritPar}
        variant="corps-fort"
        component="h2"
        sx={{ flex: '1 1 0', minWidth: 0, outline: 'none' }}
      >
        {titre}
      </Typography>
      {droite}
    </Box>
    {children}
  </Carte>
)

export default CarteBloc
