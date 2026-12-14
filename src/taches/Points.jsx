import { libellePoints } from './jours'
import Boite from '../ui/Boite'

/** Effort d'une tâche en trois points : pleins jusqu'à son nombre de points. */
const Points = ({ points, attenue = false }) => (
  <Boite component="span" role="img" aria-label={libellePoints(points)} sx={{ display: 'flex', gap: '3px', flex: 'none' }}>
    {[0, 1, 2].map((i) => (
      <Boite
        key={i}
        component="span"
        sx={{
          width: '6px', height: '6px', borderRadius: '999px',
          bgcolor: i < points ? (attenue ? 'muted' : 'ink') : 'track',
        }}
      />
    ))}
  </Boite>
)

export default Points
