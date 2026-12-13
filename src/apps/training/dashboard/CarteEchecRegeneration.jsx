import { Box, Typography } from '@mui/material'
import { space } from '../../../styles/tokens'
import Carte from '../../../ui/Carte'
import Bouton from '../../../ui/Bouton'
import BarreAttente from '../../../ui/BarreAttente'

/**
 * Régénération échouée (lot T4), en tête du dashboard : les semaines déjà prêtes
 * restent visibles dessous. « La régénération a échoué », le message lisible écrit par
 * regenerate-plan et « Réessayer » (reprise au premier bloc manquant), sans Supprimer.
 * - action : le useAction de la reprise ; sa barre remplace le bouton.
 */
const CarteEchecRegeneration = ({ message, onReessayer, action, sx }) => (
  <Carte sx={{ gap: space[14], ...sx }}>
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[4], pt: space[4], px: space[4] }}>
      <Typography variant="titre-barre" component="h2" sx={{ fontWeight: 700 }}>La régénération a échoué</Typography>
      <Typography variant="secondaire" sx={{ color: 'muted' }}>{message}</Typography>
    </Box>
    {action?.barre.visible
      ? <BarreAttente place="barre" {...action.barre} />
      : <Bouton variante="ink" onClick={onReessayer} sx={{ width: '100%' }}>Réessayer</Bouton>}
  </Carte>
)

export default CarteEchecRegeneration
