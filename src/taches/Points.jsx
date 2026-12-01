import { Box } from '@mui/material'
import { libellePoints } from './jours'

/** Effort d'une tâche en trois points : pleins jusqu'à son nombre de points. */
const Points = ({ points, attenue = false }) => (
  <Box component="span" role="img" aria-label={libellePoints(points)} sx={{ display: 'flex', gap: '3px', flex: 'none' }}>
    {[0, 1, 2].map((i) => (
      <Box
        key={i}
        component="span"
        sx={{
          width: '6px', height: '6px', borderRadius: '999px',
          bgcolor: i < points ? (attenue ? 'muted' : 'ink') : 'track',
        }}
      />
    ))}
  </Box>
)

export default Points
