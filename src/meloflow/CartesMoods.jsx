import { useEffect, useState } from 'react'
import { radius, space } from '../styles/tokens'
import Appuyable from '../ui/Appuyable'
import Carte from '../ui/Carte'
import { appuiLigne } from '../ui/appui'
import Repli from '../ui/Repli'
import { Casque, ChevronBas, ChevronDroit, Haltere, Lune, Maison, Pluie, SoleilLevant, Verre, Voiture } from '../ui/Icones'
import { EASE } from '../styles/motion'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import { chargerReserve, useMagasin } from './magasin'
import { MOMENTS } from './criteres'
import { MOODS_VISIBLES, moodsTries } from './moods'

const grilleSx = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: space[12] }

const titreSx = { px: space[4], pt: space[8] }

/** Moments visibles avant « Voir plus » (choix d'Alexis du 19 décembre 2026 : variante C). */
const MOMENTS_VISIBLES = 6

const ICONES_MOMENTS = {
  nuit: Lune, matin: SoleilLevant, route: Voiture, sport: Haltere,
  soiree: Verre, concentration: Casque, pluie: Pluie, maison: Maison,
}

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

/** Carte blanche d'un moment : icône au trait puis nom, sur une ligne. */
const CarteMoment = ({ moment, onClick }) => {
  const Icone = ICONES_MOMENTS[moment.id] ?? Lune
  return (
    <Appuyable
      onClick={onClick}
      sx={{
        bgcolor: 'surface', borderRadius: radius.card, px: space[16], minHeight: '56px',
        display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: space[12], textAlign: 'left',
      }}
    >
      <Boite component="span" sx={{ display: 'flex', flexShrink: 0 }}><Icone taille={20} /></Boite>
      <Texte variant="corps-fort" sx={{ minWidth: 0 }}>{moment.nom}</Texte>
    </Appuyable>
  )
}

/** « Voir plus » ou « Voir moins », flèche qui pivote. */
const BoutonVoirPlus = ({ ouvert, onClick }) => (
  <Appuyable
    onClick={onClick}
    aria-expanded={ouvert}
    sx={{ alignSelf: 'center', display: 'flex', alignItems: 'center', gap: space[4], color: 'muted', minHeight: '44px', px: space[12] }}
  >
    <Texte variant="secondaire" sx={{ color: 'muted' }}>{ouvert ? 'Voir moins' : 'Voir plus'}</Texte>
    <Boite component="span" sx={{
      display: 'flex', transform: ouvert ? 'rotate(180deg)' : 'none', transition: `transform 300ms ${EASE}`,
      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    }}>
      <ChevronBas taille={14} />
    </Boite>
  </Appuyable>
)

/** Ligne « Combiner moods et moments » : libellé et chevron. */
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
 * les moments en cartes blanches (6 visibles, les autres sous « Voir plus »,
 * variante C du 19 décembre 2026) et « Combiner moods et moments ». Chacun ouvre le
 * créateur. La réserve est lue en arrière-plan pour ranger les moods.
 */
const CartesMoods = ({ onOuvrir }) => {
  const { reserve } = useMagasin()
  const [tous, setTous] = useState(false)
  const [tousMoments, setTousMoments] = useState(false)

  useEffect(() => {
    if (!reserve) chargerReserve().catch((err) => console.error('[meloflow] réserve :', err))
  }, [reserve])

  const moods = moodsTries(reserve)
  const carte = (m) => <CarteMood key={m.id} mood={m} onClick={() => onOuvrir(m.id)} />
  const carteMoment = (m) => <CarteMoment key={m.id} moment={m} onClick={() => onOuvrir(`moment-${m.id}`)} />

  return (
    <>
      <Texte variant="titre-section" component="h2" sx={titreSx}>Moods</Texte>
      <Boite sx={grilleSx}>{moods.slice(0, MOODS_VISIBLES).map(carte)}</Boite>
      <Repli ouvert={tous} fondu timeout={{ enter: 380, exit: 300 }}>
        <Boite sx={grilleSx}>{moods.slice(MOODS_VISIBLES).map(carte)}</Boite>
      </Repli>
      <BoutonVoirPlus ouvert={tous} onClick={() => setTous((v) => !v)} />

      <Texte variant="titre-section" component="h2" sx={titreSx}>Moments</Texte>
      <Boite sx={grilleSx}>{MOMENTS.slice(0, MOMENTS_VISIBLES).map(carteMoment)}</Boite>
      <Repli ouvert={tousMoments} fondu timeout={{ enter: 380, exit: 300 }}>
        <Boite sx={grilleSx}>{MOMENTS.slice(MOMENTS_VISIBLES).map(carteMoment)}</Boite>
      </Repli>
      <BoutonVoirPlus ouvert={tousMoments} onClick={() => setTousMoments((v) => !v)} />
      <Carte sansMarge>
        <LigneChevron libelle="Combiner moods et moments" onClick={() => onOuvrir('surmesure')} />
      </Carte>
    </>
  )
}

export default CartesMoods
