import { Box } from '@mui/material'
import { keyframes } from '@mui/material/styles'

// Chargement de Repas (variante « menu » du prototype) : la tuile et la cloche de
// l'écran de démarrage d'iOS, à la même place (96 px, centre 20 px au-dessus du milieu),
// pour enchaîner sans saut. La cloche se lève sur un plat qui fume, se repose avec un
// petit tassement, et le plat change à chaque levée (mijoté, poisson, part de gâteau).
// Rien ne bouge avec « Réduire les animations ».

const DUREE = 2.6
const ROTATION = DUREE * 3

const tasse = keyframes`
  0%, 68% { transform: translate(12px, 17px) scale(1, 1) translate(-12px, -17px); }
  73% { transform: translate(12px, 17px) scale(1.07, 0.9) translate(-12px, -17px); }
  80% { transform: translate(12px, 17px) scale(0.97, 1.04) translate(-12px, -17px); }
  87%, 100% { transform: translate(12px, 17px) scale(1, 1) translate(-12px, -17px); }
`
const leve = keyframes`
  0%, 12% { transform: translate(0px, 0px); }
  30% { transform: translate(0px, -7.5px); }
  38% { transform: translate(0px, -6.5px); }
  46% { transform: translate(0px, -7px); }
  56% { transform: translate(0px, -6.8px); }
  70%, 100% { transform: translate(0px, 0px); }
`
const fume = keyframes`
  0%, 26% { opacity: 0; transform: translate(0px, 0.5px); }
  36% { opacity: 1; }
  58%, 100% { opacity: 0; transform: translate(0px, -2.5px); }
`
const plat = keyframes`
  0%, 33.3% { opacity: 1; }
  33.34%, 100% { opacity: 0; }
`

const COURBE = 'cubic-bezier(0.45, 0, 0.2, 1)'

const styleSvg = {
  width: 60, height: 60, overflow: 'visible',
  fill: 'none', stroke: 'var(--bg)', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
  '& *': { transformBox: 'view-box' },
  '& .tout': { transformOrigin: '0 0', animation: `${tasse} ${DUREE}s ${COURBE} infinite` },
  '& .cloche': { animation: `${leve} ${DUREE}s ${COURBE} infinite` },
  '& .vapeur': { opacity: 0, animation: `${fume} ${DUREE}s ease-out infinite` },
  '& .v2': { animationDelay: '0.12s' },
  '& .v3': { animationDelay: '0.24s' },
  '& .plat': { opacity: 0, animation: `${plat} ${ROTATION}s linear infinite` },
  '& .p1': { animationDelay: `-${DUREE * 2}s` },
  '& .p2': { animationDelay: `-${DUREE}s` },
  '@media (prefers-reduced-motion: reduce)': {
    '& .tout, & .cloche, & .vapeur, & .plat': { animation: 'none' },
    '& .p0': { opacity: 1 },
  },
}

const ChargementRepas = () => (
  <Box
    role="status"
    aria-label="Chargement de Repas"
    sx={{
      height: '100dvh', bgcolor: 'background.default',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    }}
  >
    <Box sx={{
      width: 96, height: 96, mb: '40px', borderRadius: '22px', bgcolor: 'ink',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={styleSvg}>
        <g className="tout">
          <path className="plat p0" d="M7.5 17c.4-2.2 2.2-3.2 4.5-3.2s4.1 1 4.5 3.2" />
          <g className="plat p1">
            <path d="M7 15.4c1.6-1.8 5.4-1.8 7 0-1.6 1.8-5.4 1.8-7 0zM14 15.4l2.4-1.5v3z" />
            <circle cx="9.2" cy="15" r="0.25" />
          </g>
          <g className="plat p2">
            <path d="M8 16.5h8l-8-3z" />
            <circle cx="9" cy="12.4" r="0.7" />
          </g>
          <path className="vapeur" d="M10 12.6c-.5-.7.5-1.2 0-2" />
          <path className="vapeur v2" d="M12 12.2c-.5-.7.5-1.2 0-2" />
          <path className="vapeur v3" d="M14 12.6c-.5-.7.5-1.2 0-2" />
          <path d="M2.5 17h19" />
          <g className="cloche">
            <path d="M4 17a8 8 0 0 1 16 0z" style={{ fill: 'var(--ink)' }} />
            <path d="M12 9V7.5M10.5 7.5h3" />
          </g>
        </g>
      </Box>
    </Box>
  </Box>
)

export default ChargementRepas
