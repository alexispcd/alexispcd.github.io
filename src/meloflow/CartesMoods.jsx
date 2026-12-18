import { useEffect, useState } from 'react'
import { radius, space } from '../styles/tokens'
import Appuyable from '../ui/Appuyable'
import Carte from '../ui/Carte'
import { appuiLigne } from '../ui/appui'
import Repli from '../ui/Repli'
import { ChevronBas, ChevronDroit } from '../ui/Icones'
import { EASE } from '../styles/motion'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import { chargerReserve, useMagasin } from './magasin'
import { MOMENTS } from './criteres'
import { MOODS_VISIBLES, moodsTries } from './moods'

const grilleSx = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: space[12] }

const titreSx = { px: space[4], pt: space[8] }

/** Carte d'un mood : sa couleur propre (fixe, texte blanc), nom en bas. */
const CarteMood = ({ mood, onClick }) => (
  <Appuyable
    onClick={onClick}
    sx={{
      bgcolor: mood.couleur, color: '#fff', borderRadius: radius.card, p: space[12], height: '72px',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-start', textAlign: 'left',
    }}
  >
    <Texte variant="corps-fort" sx={{ color: '#fff', fontWeight: 700 }}>{mood.nom}</Texte>
  </Appuyable>
)

/** Ligne d'un moment (ou « Combiner moods et moments ») : libellé et chevron. */
const LigneChevron = ({ libelle, onClick }) => (
  <Appuyable
    onClick={onClick}
    sx={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', textAlign: 'left',
      px: space[16], minHeight: '52px', '& + &': { borderTop: '1px solid var(--line)' }, ...appuiLigne,
    }}
  >
    <Texte variant="corps">{libelle}</Texte>
    <Boite component="span" sx={{ display: 'flex', color: 'muted' }}><ChevronDroit taille={16} /></Boite>
  </Appuyable>
)

/**
 * Moods, Moments et Sur mesure de l'onglet Playlists (maquette validée le 18
 * décembre 2026) : les 8 moods les plus présents dans ta bibliothèque, les autres
 * sous « Voir plus » (« Voir moins » ouvert, flèche qui pivote, ouverture en
 * hauteur et en fondu sur 380 ms, retour d'Alexis du 18 décembre 2026), puis
 * les moments en liste et « Combiner moods et moments ». Chacun ouvre le
 * créateur. La réserve est lue en arrière-plan pour ranger les moods.
 */
const CartesMoods = ({ onOuvrir }) => {
  const { reserve } = useMagasin()
  const [tous, setTous] = useState(false)

  useEffect(() => {
    if (!reserve) chargerReserve().catch((err) => console.error('[meloflow] réserve :', err))
  }, [reserve])

  const moods = moodsTries(reserve)
  const carte = (m) => <CarteMood key={m.id} mood={m} onClick={() => onOuvrir(m.id)} />

  return (
    <>
      <Texte variant="titre-section" component="h2" sx={titreSx}>Moods</Texte>
      <Boite sx={grilleSx}>{moods.slice(0, MOODS_VISIBLES).map(carte)}</Boite>
      <Repli ouvert={tous} fondu timeout={{ enter: 380, exit: 300 }}>
        <Boite sx={grilleSx}>{moods.slice(MOODS_VISIBLES).map(carte)}</Boite>
      </Repli>
      <Appuyable
        onClick={() => setTous((v) => !v)}
        aria-expanded={tous}
        sx={{ alignSelf: 'center', display: 'flex', alignItems: 'center', gap: space[4], color: 'muted', minHeight: '44px', px: space[12] }}
      >
        <Texte variant="secondaire" sx={{ color: 'muted' }}>{tous ? 'Voir moins' : 'Voir plus'}</Texte>
        <Boite component="span" sx={{
          display: 'flex', transform: tous ? 'rotate(180deg)' : 'none', transition: `transform 300ms ${EASE}`,
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        }}>
          <ChevronBas taille={14} />
        </Boite>
      </Appuyable>

      <Texte variant="titre-section" component="h2" sx={titreSx}>Moments</Texte>
      <Carte sansMarge>
        {MOMENTS.map((m) => <LigneChevron key={m.id} libelle={m.nom} onClick={() => onOuvrir(`moment-${m.id}`)} />)}
        <LigneChevron libelle="Combiner moods et moments" onClick={() => onOuvrir('surmesure')} />
      </Carte>
    </>
  )
}

export default CartesMoods
