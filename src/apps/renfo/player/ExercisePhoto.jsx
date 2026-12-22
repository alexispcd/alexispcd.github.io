import { useEffect, useState } from 'react'
import { photoUrl } from '../content'
import { radius, space } from '../../../styles/tokens'
import { DURATION, transition } from '../../../styles/motion'
import { sansMouvement } from '../../../ui/appui'
import { useReduireAnimations } from '../../../ui/useReduireAnimations'
import Boite from '../../../ui/Boite'

// Alternance départ et arrivée.
const ALTERNATE_MS = 1200
const FRAMES = [0, 1]

/**
 * Photo d'un exercice : départ et arrivée en alternance, deux points disent l'image
 * affichée. Cadre blanc dans les deux thèmes car les photos sont sur fond blanc,
 * `contain` car leurs formats varient. Animations réduites : les deux côte à côte,
 * sans alterner. Rien sans photo. À monter avec `key={slug}`.
 */
const ExercisePhoto = ({ slug, sx }) => {
  const hasPhoto = Boolean(photoUrl(slug, 0))
  const cote = useReduireAnimations()
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    if (!hasPhoto || cote) return undefined
    const id = setInterval(() => setFrame((f) => 1 - f), ALTERNATE_MS)
    return () => clearInterval(id)
  }, [hasPhoto, cote])

  if (!hasPhoto) return null

  return (
    <Boite
      aria-hidden="true"
      sx={{ position: 'relative', width: '100%', borderRadius: radius.inner, overflow: 'hidden', flexShrink: 0, bgcolor: '#ffffff', ...sx }}
    >
      {FRAMES.map((f) => (
        <Boite
          key={f}
          component="img"
          src={photoUrl(slug, f)}
          alt=""
          sx={{
            position: 'absolute', top: 0, left: cote && f === 1 ? '50%' : 0, width: cote ? '50%' : '100%', height: '100%', objectFit: 'contain',
            opacity: cote || frame === f ? 1 : 0, transition: transition('opacity', DURATION.fade), ...sansMouvement(),
          }}
        />
      ))}
      {!cote && <Boite sx={{ position: 'absolute', bottom: space[8], left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: space[8] }}>
        {FRAMES.map((f) => (
          <Boite key={f} sx={{ width: '7px', height: '7px', borderRadius: radius.pill, bgcolor: frame === f ? 'ink' : 'track' }} />
        ))}
      </Boite>}
    </Boite>
  )
}

export default ExercisePhoto
