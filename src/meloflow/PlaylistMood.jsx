import { useEffect, useMemo, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import { DUREES } from '../lib/durees'
import { radius, space } from '../styles/tokens'
import Page from '../ui/Page'
import Carte from '../ui/Carte'
import Bouton from '../ui/Bouton'
import BarreBas from '../ui/BarreBas'
import BarreAttente from '../ui/BarreAttente'
import BoutonIcone from '../ui/BoutonIcone'
import ControleSegmente from '../ui/ControleSegmente'
import Curseur from '../ui/Curseur'
import PastilleACocher from '../ui/PastilleACocher'
import Appuyable from '../ui/Appuyable'
import { Croix, LienExterne } from '../ui/Icones'
import { useAction } from '../ui/useAction'
import { useFinAttente } from '../ui/useFinAttente'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import EnTete from './EnTete'
import Mosaique from './Mosaique'
import { Pochette } from './Stats'
import { creerPlaylistMood, lireMoods } from './collecteApi'
import { chargerReserve, majMagasin, useMagasin } from './magasin'
import { dessinerPochette } from './pochette'
import { lienSpotify } from './playlist'
import { nomGenre } from './stats'
import {
  PALIERS, REGLAGES_DEFAUT, genresProposes, moodDe, nomPlaylistMood, phraseEnergie, pochettesDe, resumeMood,
  selectionner, sousLigneMood, titresDuMood,
} from './moods'

const SOURCES = [{ valeur: 'tout', libelle: 'Tout' }, { valeur: 'likes', libelle: 'Likes' }, { valeur: 'recent', libelle: '6 derniers mois' }]
const TAILLES = [{ valeur: 20, libelle: '20' }, { valeur: 40, libelle: '40' }, { valeur: 60, libelle: '60' }]
const ORDRES = [{ valeur: 'montee', libelle: 'Montée' }, { valeur: 'melange', libelle: 'Mélangé' }]

const cleReglages = (id) => `meloflow-reglages-mood-${id}`

/** Réglages d'un mood : gardés sur l'appareil, sinon ceux de sa playlist, sinon par défaut. */
const reglagesDe = (mood, existante) => {
  const defaut = { ...REGLAGES_DEFAUT, energie: mood.energie }
  try {
    const lus = JSON.parse(localStorage.getItem(cleReglages(mood.id)) ?? 'null')
    if (lus && typeof lus === 'object') return { ...defaut, ...lus }
  } catch {
    // Stockage illisible : réglages de la playlist ou par défaut.
  }
  return existante?.reglages ? { ...defaut, ...existante.reglages } : defaut
}

const garder = (id, r) => {
  try {
    localStorage.setItem(cleReglages(id), JSON.stringify(r))
  } catch {
    // Stockage indisponible (navigation privée) : réglages perdus à la fermeture.
  }
}

const ligneSx = {
  display: 'flex', alignItems: 'center', gap: space[12], minHeight: '56px', px: space[16], py: space[8],
  '& + &': { borderTop: '1px solid var(--line)' },
}

const blocSx = { ...ligneSx, flexDirection: 'column', alignItems: 'stretch', gap: space[8], py: space[12] }

/** Jauge de l'énergie d'un titre (rang de 0 à 100), vide sans énergie connue. */
const Jauge = ({ energie }) => (
  <Boite
    aria-label={energie == null ? 'Énergie inconnue' : `Énergie ${energie} sur 100`}
    sx={{ width: '44px', height: '6px', borderRadius: radius.pill, bgcolor: 'track', position: 'relative', flexShrink: 0 }}
  >
    {energie != null && (
      <Boite sx={{ position: 'absolute', inset: 0, width: `${Math.max(energie, 6)}%`, borderRadius: radius.pill, bgcolor: 'ink' }} />
    )}
  </Boite>
)

/**
 * Créateur d'une playlist de mood (`#/mood/:id`, maquette validée le 17 décembre
 * 2026) : énergie (plage de rangs, curseur à deux poignées), source, genres,
 * taille et ordre, puis l'aperçu (une croix retire un titre, le suivant prend sa
 * place ; « Autre sélection » rebat les préférés) et « Créer sur Spotify » ou
 * « Mettre à jour sur Spotify ». Tout se calcule sur l'appareil (moods.js).
 */
const PlaylistMoodPage = ({ id }) => {
  const mood = moodDe(id)
  const navigate = useAppNavigate()
  const location = useLocation()
  const { reserve, moods } = useMagasin()
  const existante = (moods ?? []).find((p) => p.mood === id) ?? null
  const [reglages, setReglages] = useState(() => (mood ? reglagesDe(mood, existante) : REGLAGES_DEFAUT))
  const [retires, setRetires] = useState([])
  const [graine, setGraine] = useState(0)
  const [echec, setEchec] = useState(false)
  const attente = useFinAttente(!reserve && !echec)
  const creation = useAction({
    attente: 'Création de ta playlist sur Spotify',
    duree: DUREES.playlistMeloflow,
    echec: 'Ta playlist n\'a pas pu être créée sur Spotify. Réessaie.',
  })

  useEffect(() => {
    if (reserve || echec) return
    chargerReserve().catch((err) => {
      console.error('[meloflow] réserve :', err)
      setEchec(true)
    })
  }, [reserve, echec])

  const changer = (champs) => {
    const suivants = { ...reglages, ...champs }
    setReglages(suivants)
    garder(id, suivants)
  }

  const duMood = useMemo(() => (reserve && mood ? titresDuMood(reserve, id, reglages) : []), [reserve, mood, id, reglages])
  const genres = useMemo(() => genresProposes(duMood), [duMood])
  const genresChoisis = useMemo(() => (reglages.genres ?? []).filter((g) => genres.includes(g)), [reglages.genres, genres])
  const titres = useMemo(
    () => (reserve && mood ? selectionner(reserve, id, { ...reglages, genres: genresChoisis }, { retires, graine }) : []),
    [reserve, mood, id, reglages, genresChoisis, retires, graine],
  )

  const retour = () => (location.key === 'default' ? navigate('/', { replace: true, direction: 'back' }) : navigate(-1))

  if (!mood) {
    return (
      <Page>
        <EnTete titre="Mood" onBack={retour} />
        <CarteSysteme titre="Ce mood n'existe pas" phrase="Reviens aux playlists pour en choisir un." bouton="Retour" onClick={retour} />
      </Page>
    )
  }

  if (attente.visible) {
    return (
      <>
        <EnTete titre={mood.nom} onBack={retour} />
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.reserveMeloflow} {...attente} />
        </Boite>
      </>
    )
  }

  if (echec) {
    return (
      <Page>
        <EnTete titre={mood.nom} onBack={retour} />
        <CarteSysteme
          titre="Tes titres n'ont pas pu être lus"
          phrase="Vérifie ta connexion, puis réessaie."
          bouton="Réessayer"
          onClick={() => setEchec(false)}
        />
      </Page>
    )
  }

  const basculerGenre = (g) => changer({
    genres: genresChoisis.includes(g) ? genresChoisis.filter((x) => x !== g) : [...genresChoisis, g],
  })
  const sansEnergie = duMood.filter((t) => t.energie == null).length
  const vide = titres.length === 0

  const creer = async () => {
    if (creation.enCours || vide) return
    const pochettes = pochettesDe(titres)
    const reglagesEnvoyes = { ...reglages, genres: genresChoisis }
    const { ok } = await creation.lancer(async () => {
      const image = await dessinerPochette(pochettes, [mood.nom, 'Meloflow'])
      return creerPlaylistMood({ mood: id, titres: titres.map((t) => t.id), pochettes, reglages: reglagesEnvoyes, image })
    })
    if (!ok) return
    lireMoods().then((liste) => majMagasin({ moods: liste }), (err) => console.error('[meloflow] moods :', err))
  }

  return (
    <Page bas={(
      <BarreBas phrase={vide ? 'Aucun titre avec ces réglages.' : undefined}>
        {creation.enCours ? <BarreAttente place="barre" {...creation.barre} /> : (
          <Bouton pleineLargeur disabled={vide} raisonDansBarre onClick={creer}>
            {existante ? 'Mettre à jour sur Spotify' : 'Créer sur Spotify'}
          </Bouton>
        )}
      </BarreBas>
    )}>
      <EnTete titre={mood.nom} onBack={retour} />

      <Carte sansMarge>
        <Boite sx={blocSx}>
          <Texte variant="corps">Énergie</Texte>
          <Curseur
            valeur={reglages.energie}
            min={0}
            max={100}
            pas={5}
            libelle="Énergie"
            formater={(v) => `${v} sur 100`}
            onChange={(energie) => changer({ energie })}
          />
          <Boite sx={{ display: 'flex', justifyContent: 'space-between' }}>
            {PALIERS.map((p) => <Texte key={p} variant="legende" sx={{ color: 'muted' }}>{p}</Texte>)}
          </Boite>
          <Texte variant="legende" sx={{ color: 'muted' }}>
            Volume et tempo du titre (Deezer), corrigés par le genre. {phraseEnergie(duMood.length, sansEnergie)}
          </Texte>
        </Boite>
        <Boite sx={blocSx}>
          <Texte variant="corps">Puiser dans</Texte>
          <ControleSegmente options={SOURCES} valeur={reglages.source} onChange={(source) => changer({ source })} label="Puiser dans" />
        </Boite>
        {genres.length > 0 && (
          <Boite sx={blocSx}>
            <Texte variant="corps">Genres</Texte>
            <Boite sx={{ display: 'flex', gap: space[8], overflowX: 'auto', mx: `-${space[16]}`, px: space[16], scrollbarWidth: 'none' }}>
              <PastilleACocher choisie={genresChoisis.length === 0} onClick={() => changer({ genres: [] })}>Tous</PastilleACocher>
              {genres.map((g) => (
                <PastilleACocher key={g} choisie={genresChoisis.includes(g)} onClick={() => basculerGenre(g)}>{nomGenre(g)}</PastilleACocher>
              ))}
            </Boite>
          </Boite>
        )}
        <Boite sx={ligneSx}>
          <Texte variant="corps" sx={{ flex: 1 }}>Titres</Texte>
          <Boite sx={{ width: '170px' }}>
            <ControleSegmente options={TAILLES} valeur={reglages.taille} onChange={(taille) => changer({ taille })} label="Titres" />
          </Boite>
        </Boite>
        <Boite sx={ligneSx}>
          <Texte variant="corps" sx={{ flex: 1 }}>Ordre</Texte>
          <Boite sx={{ width: '200px' }}>
            <ControleSegmente options={ORDRES} valeur={reglages.ordre} onChange={(ordre) => changer({ ordre })} label="Ordre" />
          </Boite>
        </Boite>
      </Carte>

      <Boite sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', px: space[4], pt: space[8] }}>
        <Texte variant="titre-section" component="h2">Aperçu</Texte>
        <Appuyable onClick={() => { setGraine((g) => g + 1); setRetires([]) }} sx={{ color: 'muted' }}>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>Autre sélection</Texte>
        </Appuyable>
      </Boite>
      <Boite sx={{ display: 'flex', gap: space[16], alignItems: 'center', px: space[4] }}>
        <Mosaique images={pochettesDe(titres)} lignes={[mood.nom, 'Meloflow']} taille={80} />
        <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: space[4] }}>
          <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>{nomPlaylistMood(id)}</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>{resumeMood(titres)}</Texte>
          {existante && (
            <Appuyable
              href={lienSpotify(existante.spotify_id)}
              target="_blank"
              rel="noopener"
              sx={{ alignSelf: 'flex-start', gap: space[4], color: 'ink', fontWeight: 600 }}
            >
              <Texte variant="secondaire" sx={{ fontWeight: 600 }}>Ouvrir dans Spotify</Texte>
              <LienExterne taille={16} />
            </Appuyable>
          )}
        </Boite>
      </Boite>
      {titres.length > 0 && (
        <Carte sansMarge>
          {titres.map((t) => (
            <Boite key={t.id} sx={ligneSx}>
              <Pochette image={t.image} />
              <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <Texte variant="corps-fort" noWrap>{t.nom}</Texte>
                <Texte variant="secondaire" noWrap sx={{ color: 'muted' }}>{sousLigneMood(t)}</Texte>
              </Boite>
              <Jauge energie={t.energie} />
              <BoutonIcone label={`Retirer ${t.nom}`} onClick={() => setRetires((r) => [...r, t.id])} sx={{ color: 'muted', mr: '-10px' }}>
                <Croix />
              </BoutonIcone>
            </Boite>
          ))}
        </Carte>
      )}
    </Page>
  )
}

/** Une page neuve par mood : réglages, retraits et graine ne passent pas d'un mood à l'autre. */
const PlaylistMood = () => {
  const { id } = useParams()
  return <PlaylistMoodPage key={id} id={id} />
}

export default PlaylistMood
