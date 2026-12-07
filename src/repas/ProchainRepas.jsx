import { Box, ButtonBase, Typography } from '@mui/material'
import Carte from '../ui/Carte'
import { LienExterne } from '../ui/Icones'
import { focusContour } from '../ui/appui'
import { radius, size, space } from '../styles/tokens'

/** Carte « Prochain repas » : quand, puis chaque plat avec son bouton Jow rond. */
const ProchainRepas = ({ quand, plats }) => (
  <Carte sx={{ gap: space[4], py: space[12], pr: space[12], flexShrink: 0 }}>
    <Typography variant="etiquette" sx={{ color: 'muted' }}>{`Prochain repas · ${quand}`}</Typography>
    {plats.map((p) => (
      <Box key={p.id} sx={{ display: 'flex', alignItems: 'center', gap: space[8], minHeight: size.cible }}>
        <Typography variant="titre-barre" component="p" sx={{ flex: 1, minWidth: 0, fontWeight: 700 }} noWrap>{p.name}</Typography>
        {p.jow_url && (
          <ButtonBase
            component="a"
            href={p.jow_url}
            target="_blank"
            rel="noopener"
            aria-label={`Ouvrir ${p.name} dans Jow`}
            sx={{
              width: size.cible, height: size.cible, flexShrink: 0, borderRadius: radius.pill,
              bgcolor: 'chip', color: 'ink', ...focusContour,
            }}
          >
            <LienExterne taille={20} />
          </ButtonBase>
        )}
      </Box>
    ))}
  </Carte>
)

export default ProchainRepas
