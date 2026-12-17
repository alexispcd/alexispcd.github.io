import { radius, space } from '../styles/tokens'
import BandeauChiffres from '../ui/BandeauChiffres'
import BoutonIcone from '../ui/BoutonIcone'
import Carte from '../ui/Carte'
import ControleSegmente from '../ui/ControleSegmente'
import { ChevronDroit, ChevronRetour } from '../ui/Icones'
import Appuyable from '../ui/Appuyable'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import {
  barresTempo, bornes, cellulesBandeau, lignesGenres, decaler, duree, grilleChaleur, libellePeriode, periodeCourante, reperes, serieComplete,
} from './stats'

const nombre = new Intl.NumberFormat('fr-FR')
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const OPTIONS = [{ valeur: 'mois', libelle: 'Mois' }, { valeur: 'annee', libelle: 'Année' }, { valeur: 'tout', libelle: 'Tout' }]

/** Pochette d'album (ronde pour un artiste), ou un carré vide. */
export const Pochette = ({ image, rond = false, taille = 40 }) => (
  <Boite sx={{
    width: `${taille}px`, height: `${taille}px`, flexShrink: 0, overflow: 'hidden',
    borderRadius: rond ? radius.pill : radius.small, bgcolor: 'chip',
  }}>
    {image && <Boite component="img" src={image} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
  </Boite>
)

/** Ligne d'un classement : rang, pochette, nom et sous-titre, valeur à droite. */
export const LigneTop = ({ rang, image, rond, titre, sous, valeur }) => (
  <Boite sx={{
    display: 'flex', alignItems: 'center', gap: space[12], minHeight: '60px', px: space[16], py: space[8],
    '& + &': { borderTop: '1px solid var(--line)' },
  }}>
    <Texte variant="secondaire" sx={{ minWidth: '16px', color: 'muted', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{rang}</Texte>
    <Pochette image={image} rond={rond} />
    <Boite sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <Texte variant="corps-fort" noWrap>{titre}</Texte>
      {sous && <Texte variant="secondaire" noWrap sx={{ color: 'muted' }}>{sous}</Texte>}
    </Boite>
    <Texte variant="secondaire" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{valeur}</Texte>
  </Boite>
)

/** Lignes des tops : titres (nombre d'écoutes) ou artistes (temps d'écoute). */
export const LignesTitres = ({ titres }) => titres.map((t, i) => (
  <LigneTop key={t.id} rang={i + 1} image={t.image} titre={t.nom} sous={t.artistes} valeur={nombre.format(t.ecoutes)} />
))
export const LignesArtistes = ({ artistes }) => artistes.map((a, i) => (
  <LigneTop key={a.nom} rang={i + 1} image={a.image} rond titre={a.nom} valeur={duree(a.ms)} />
))

/** Choix de la période : Mois, Année ou Tout, puis la période et ses flèches. */
export const ChoixPeriode = ({ periode, aujourdhui, premiere, onChange }) => {
  const { avant, apres } = bornes(periode, aujourdhui, premiere)
  return (
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4] }}>
      <ControleSegmente
        options={OPTIONS}
        valeur={periode.type}
        onChange={(type) => onChange(periodeCourante(type, aujourdhui))}
        label="Période"
      />
      <Boite sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <BoutonIcone label="Période précédente" disabled={!avant} onClick={() => onChange(decaler(periode, -1))}
          sx={{ visibility: periode.type === 'tout' ? 'hidden' : 'visible', opacity: avant ? 1 : 0.25 }}>
          <ChevronRetour />
        </BoutonIcone>
        <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>{libellePeriode(periode)}</Texte>
        <BoutonIcone label="Période suivante" disabled={!apres} onClick={() => onChange(decaler(periode, 1))}
          sx={{ visibility: periode.type === 'tout' ? 'hidden' : 'visible', opacity: apres ? 1 : 0.25 }}>
          <ChevronDroit />
        </BoutonIcone>
      </Boite>
    </Boite>
  )
}

const Section = ({ titre, onToutVoir, children }) => (
  <Boite component="section" sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
    <Boite sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: space[4], minHeight: '32px' }}>
      <Texte variant="titre-section" component="h2">{titre}</Texte>
      {onToutVoir && (
        <Appuyable onClick={onToutVoir} sx={{ px: space[8], minHeight: '32px', borderRadius: radius.pill, color: 'muted' }}>
          <Texte variant="secondaire" component="span" sx={{ fontWeight: 600 }}>Tout voir</Texte>
        </Appuyable>
      )}
    </Boite>
    {children}
  </Boite>
)

const ETIQUETTES_SERIE = { mois: 'TEMPS PAR JOUR', annee: 'TEMPS PAR MOIS', tout: 'TEMPS PAR AN' }

/** Barres du temps d'écoute, jour, mois ou année ; la période en cours en ink. */
const Barres = ({ periode, stats, aujourdhui }) => {
  const serie = serieComplete(periode, stats.serie, aujourdhui)
  if (serie.length === 0) return null
  const max = Math.max(...serie.map((p) => p.valeur), 1)
  const libelles = reperes(serie)
  const pic = serie.reduce((a, p) => (p.valeur > a.valeur ? p : a), serie[0])
  return (
    <Carte sx={{ gap: space[8] }}>
      <Boite sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Texte variant="etiquette" sx={{ color: 'muted' }}>{ETIQUETTES_SERIE[periode.type]}</Texte>
        {pic.valeur > 0 && <Texte variant="etiquette" sx={{ color: 'muted' }}>{`MAX ${duree(pic.valeur).toUpperCase()}`}</Texte>}
      </Boite>
      <Boite role="img" aria-label={`Temps d'écoute, maximum ${duree(pic.valeur)}`} sx={{ display: 'flex', alignItems: 'flex-end', gap: serie.length > 20 ? '3px' : '6px', height: '84px' }}>
        {serie.map((p) => (
          <Boite key={p.cle} sx={{
            flex: 1, borderRadius: '3px',
            height: p.valeur > 0 ? `${Math.max(3, Math.round((84 * p.valeur) / max))}px` : '2px',
            bgcolor: p.courant ? 'ink' : p.valeur > 0 ? 'bar' : 'track',
            opacity: p.futur ? 0.4 : 1,
          }} />
        ))}
      </Boite>
      <Boite sx={{ display: 'flex', gap: serie.length > 20 ? '3px' : '6px' }}>
        {libelles.map((l, i) => (
          <Texte key={i} variant="legende" sx={{ flex: 1, color: 'muted', textAlign: 'center', whiteSpace: 'nowrap', overflow: 'visible' }}>{l}</Texte>
        ))}
      </Boite>
    </Carte>
  )
}

/** Carte de chaleur : jour de la semaine par heure, à Paris. */
const Chaleur = ({ stats }) => {
  const grille = grilleChaleur(stats.chaleur)
  return (
    <Carte sx={{ gap: space[8] }}>
      <Texte variant="etiquette" sx={{ color: 'muted' }}>QUAND TU ÉCOUTES</Texte>
      <Boite role="img" aria-label="Écoutes par jour de la semaine et par heure" sx={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        {grille.map((ligne, j) => (
          <Boite key={j} sx={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
            <Texte variant="legende" sx={{ width: '14px', color: 'muted' }}>{JOURS[j]}</Texte>
            {ligne.map((v, h) => (
              <Boite key={h} sx={{ flex: 1, height: '12px', borderRadius: '3px', bgcolor: v > 0 ? 'ink' : 'track', opacity: v > 0 ? 0.15 + v * 0.85 : 1 }} />
            ))}
          </Boite>
        ))}
      </Boite>
      <Boite sx={{ display: 'flex', justifyContent: 'space-between', pl: '16px' }}>
        {['0 h', '6 h', '12 h', '18 h', '23 h'].map((t) => <Texte key={t} variant="legende" sx={{ color: 'muted' }}>{t}</Texte>)}
      </Boite>
    </Carte>
  )
}

/** Genres : part du temps d'écoute classé où chaque genre apparaît (lot M4). */
const Genres = ({ stats }) => {
  const vue = lignesGenres(stats)
  if (!vue) return null
  return (
    <Carte sx={{ gap: space[12] }}>
      {vue.lignes.map((g, i) => (
        <Boite key={g.nom} sx={{ display: 'flex', flexDirection: 'column', gap: space[4] }}>
          <Boite sx={{ display: 'flex', justifyContent: 'space-between', gap: space[8] }}>
            <Texte variant="corps-fort" noWrap>{g.nom}</Texte>
            <Texte variant="secondaire" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{`${g.pct} %`}</Texte>
          </Boite>
          <Boite sx={{ height: '8px', borderRadius: '4px', bgcolor: 'track' }}>
            <Boite sx={{ width: `${g.pct}%`, height: '100%', borderRadius: '4px', bgcolor: i === 0 ? 'ink' : 'bar' }} />
          </Boite>
        </Boite>
      ))}
      <Texte variant="legende" sx={{ color: 'muted' }}>
        {`Part de ton temps d'écoute où le genre apparaît, d'après l'artiste principal de chaque titre (Spotify, MusicBrainz). ${vue.classee} % de ton écoute est classée.`}
      </Texte>
    </Carte>
  )
}

/** Tempo : écoutes par tranche de 10 BPM (Deezer), la tranche de la médiane en ink. */
const Tempo = ({ stats }) => {
  const vue = barresTempo(stats)
  if (!vue) return null
  const max = Math.max(...vue.barres.map((b) => b.n), 1)
  const trancheMediane = vue.median == null ? null : Math.min(190, Math.max(60, Math.floor(vue.median / 10) * 10))
  return (
    <Carte sx={{ gap: space[8] }}>
      <Boite sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Texte variant="etiquette" sx={{ color: 'muted' }}>BPM DE TES ÉCOUTES</Texte>
        {vue.median != null && <Texte variant="etiquette" sx={{ color: 'muted' }}>{`MÉDIANE ${vue.median}`}</Texte>}
      </Boite>
      <Boite role="img" aria-label={`Tempo de tes écoutes, médiane ${vue.median ?? 'inconnue'} BPM`} sx={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '64px' }}>
        {vue.barres.map((b) => (
          <Boite key={b.tranche} sx={{
            flex: 1, borderRadius: '3px',
            height: b.n > 0 ? `${Math.max(3, Math.round((64 * b.n) / max))}px` : '2px',
            bgcolor: b.tranche === trancheMediane ? 'ink' : b.n > 0 ? 'bar' : 'track',
          }} />
        ))}
      </Boite>
      <Boite sx={{ display: 'flex', justifyContent: 'space-between' }}>
        {['60', '100', '140', '190+'].map((t) => <Texte key={t} variant="legende" sx={{ color: 'muted' }}>{t}</Texte>)}
      </Boite>
      <Texte variant="legende" sx={{ color: 'muted' }}>{`BPM connu pour ${vue.connu} % de tes écoutes (Deezer).`}</Texte>
    </Carte>
  )
}

/**
 * Statistiques de l'accueil (lot M2, variante A) : période, chiffres, top 5 titres
 * et artistes (« Tout voir » ouvre la liste de 50), temps par jour, mois ou année,
 * et carte de chaleur. `stats` à null : la lecture a échoué.
 */
const Stats = ({ stats, periode, aujourdhui, premiere, onPeriode, onToutVoir, enCours, onReessayer }) => (
  <>
    <ChoixPeriode periode={periode} aujourdhui={aujourdhui} premiere={premiere} onChange={onPeriode} />
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12], opacity: enCours ? 0.5 : 1, transition: 'opacity 150ms' }}>
      {!stats ? (
        <Carte sx={{ gap: space[8] }}>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>Tes statistiques n'ont pas pu être lues.</Texte>
          <Appuyable onClick={onReessayer} sx={{ alignSelf: 'flex-start', minHeight: '32px' }}>
            <Texte variant="secondaire" component="span" sx={{ fontWeight: 600 }}>Réessayer</Texte>
          </Appuyable>
        </Carte>
      ) : stats.ecoutes === 0 ? (
        <Carte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>
            {`Aucune écoute ${periode.type === 'mois' ? 'ce mois-là' : periode.type === 'annee' ? 'cette année-là' : 'pour le moment'}. La collecte garde tes écoutes toutes les 30 minutes, et l'import ajoute ton historique.`}
          </Texte>
        </Carte>
      ) : (
        <>
          <BandeauChiffres cellules={cellulesBandeau(stats, periode)} sx={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }} />
          <Section titre="Titres" onToutVoir={stats.topTitres.length > 5 ? () => onToutVoir('titres') : undefined}>
            <Carte sansMarge><LignesTitres titres={stats.topTitres.slice(0, 5)} /></Carte>
          </Section>
          <Section titre="Artistes" onToutVoir={stats.topArtistes.length > 5 ? () => onToutVoir('artistes') : undefined}>
            <Carte sansMarge><LignesArtistes artistes={stats.topArtistes.slice(0, 5)} /></Carte>
          </Section>
          {lignesGenres(stats) && <Section titre="Genres"><Genres stats={stats} /></Section>}
          {barresTempo(stats) && <Section titre="Tempo"><Tempo stats={stats} /></Section>}
          <Section titre="Habitudes">
            <Barres periode={periode} stats={stats} aujourdhui={aujourdhui} />
            <Chaleur stats={stats} />
          </Section>
        </>
      )}
    </Boite>
  </>
)

export default Stats
