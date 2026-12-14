import { radius } from '../styles/tokens'
import Boite from '../ui/Boite'

const coin = (cote) => ({
  position: 'absolute', top: 0, [cote]: 0, width: radius.card, height: radius.card,
  // Fond de la page partout sauf dans le quart de disque : la carte coupée par le haut
  // de la zone qui défile garde ses coins arrondis.
  background: `radial-gradient(circle at ${cote === 'left' ? '100%' : '0%'} 100%, transparent calc(${radius.card} - 0.5px), var(--bg) ${radius.card})`,
})

/**
 * Deux coins concaves de la couleur du fond, posés en haut d'une zone qui défile, sur
 * les bords des cartes : une carte qui passe sous le haut de la zone y garde son arrondi.
 * Le parent est positionné ; `sx` place la bande (haut, marges des côtés).
 */
const CoinsArrondis = ({ sx }) => (
  <Boite aria-hidden sx={{ position: 'absolute', left: 0, right: 0, height: radius.card, pointerEvents: 'none', zIndex: 2, ...sx }}>
    <Boite sx={coin('left')} />
    <Boite sx={coin('right')} />
  </Boite>
)

export default CoinsArrondis
