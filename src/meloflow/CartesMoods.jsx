import { useEffect } from 'react'
import { radius, space } from '../styles/tokens'
import Appuyable from '../ui/Appuyable'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import { chargerReserve, useMagasin } from './magasin'
import { MOODS, compteMood } from './moods'

const grilleSx = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: space[12] }

/**
 * Une carte de mood : sa couleur propre (fixe, comme les bandes de Renfo), nom en
 * haut, sous-ligne en bas, avec le nombre de titres une fois la réserve lue.
 */
const CarteMood = ({ mood, compte, onClick }) => (
  <Appuyable
    onClick={onClick}
    sx={{
      bgcolor: mood.couleur, color: '#fff', borderRadius: radius.card, p: space[16], height: '112px',
      display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-start', textAlign: 'left',
    }}
  >
    <Texte variant="titre-barre" sx={{ fontWeight: 700, color: '#fff' }}>{mood.nom}</Texte>
    <Texte variant="legende" sx={{ color: '#fff', opacity: 0.9 }}>
      {compte && !mood.ambiance ? `${mood.sous} · ${compte}` : mood.sous}
    </Texte>
  </Appuyable>
)

/**
 * Section Moods de l'onglet Playlists : les quatre moods d'énergie, puis les
 * ambiances. La réserve est lue en arrière-plan pour compter les titres ; sans
 * elle, les cartes restent sans nombre.
 */
const CartesMoods = ({ onOuvrir }) => {
  const { reserve } = useMagasin()

  useEffect(() => {
    if (!reserve) chargerReserve().catch((err) => console.error('[meloflow] réserve :', err))
  }, [reserve])

  const carte = (m) => <CarteMood key={m.id} mood={m} compte={compteMood(reserve, m.id)} onClick={() => onOuvrir(m.id)} />

  return (
    <>
      <Texte variant="titre-section" component="h2" sx={{ px: space[4], pt: space[8] }}>Moods</Texte>
      <Boite sx={grilleSx}>{MOODS.filter((m) => !m.ambiance).map(carte)}</Boite>
      <Texte variant="etiquette" sx={{ color: 'muted', px: space[4], pt: space[8] }}>AMBIANCES</Texte>
      <Boite sx={grilleSx}>{MOODS.filter((m) => m.ambiance).map(carte)}</Boite>
    </>
  )
}

export default CartesMoods
