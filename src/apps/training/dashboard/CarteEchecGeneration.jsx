import { Box, Typography } from '@mui/material'
import { space } from '../../../styles/tokens'
import Page from '../../../ui/Page'
import Carte from '../../../ui/Carte'
import Bouton from '../../../ui/Bouton'
import BarreAttente from '../../../ui/BarreAttente'

/**
 * Génération échouée, sur la page du plan (lot T3) : « La génération a échoué », le
 * message lisible écrit par generate-plan, « Supprimer » (chip) et « Réessayer » (ink).
 * - message : texte affiché sous le titre.
 * - action : le useAction en cours (relance ou suppression) ; sa barre remplace les boutons.
 */
const CarteEchecGeneration = ({ message, onSupprimer, onReessayer, action }) => (
  <Page>
    <Carte sx={{ gap: space[14] }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[4], pt: space[4], px: space[4] }}>
        <Typography variant="titre-barre" component="h1" sx={{ fontWeight: 700 }}>La génération a échoué</Typography>
        <Typography variant="secondaire" sx={{ color: 'muted' }}>{message}</Typography>
      </Box>
      {action?.barre.visible
        ? <BarreAttente place="barre" {...action.barre} />
        : (
          <Box sx={{ display: 'flex', gap: space[8] }}>
            <Bouton variante="chip" onClick={onSupprimer} sx={{ flex: 1, minWidth: 0 }}>Supprimer</Bouton>
            <Bouton variante="ink" onClick={onReessayer} sx={{ flex: 2, minWidth: 0 }}>Réessayer</Bouton>
          </Box>
        )}
    </Carte>
  </Page>
)

export default CarteEchecGeneration
