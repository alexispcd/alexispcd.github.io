import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import { DUREES } from '../lib/durees'
import { space } from '../styles/tokens'
import Page from '../ui/Page'
import Carte from '../ui/Carte'
import Bouton from '../ui/Bouton'
import BarreBas from '../ui/BarreBas'
import BarreAttente from '../ui/BarreAttente'
import BoutonIcone from '../ui/BoutonIcone'
import ControleSegmente from '../ui/ControleSegmente'
import Interrupteur from '../ui/Interrupteur'
import Pastille from '../ui/Pastille'
import PastilleACocher from '../ui/PastilleACocher'
import Appuyable from '../ui/Appuyable'
import { ChevronDroit, ChevronRetour, Croix, LienExterne } from '../ui/Icones'
import { useAction } from '../ui/useAction'
import { useFinAttente } from '../ui/useFinAttente'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import EnTete from './EnTete'
import Mosaique from './Mosaique'
import PochetteLecture from './Lecture'
import { creerPlaylist, lireCandidatsBruts, lirePlaylists } from './collecteApi'
import { majMagasin } from './magasin'
import { dessinerPochette } from './pochette'
import {
  REGLAGES_DEFAUT, adresseDuMois, bornesMois, lienSpotify, lireCandidats, moisDepuisAdresse, moisVoisin, nomPlaylist,
  genresDuMois, noter, phraseOrdre, phrasePrecedente, pochettesDe, resumeSelection, selectionner, sousLigne,
} from './playlist'
import { aujourdhuiParis, libellePeriode, nomGenre } from './stats'

const CLE_REGLAGES = 'meloflow-reglages-playlist'

/** Réglages du créateur, gardés sur l'appareil d'une fois sur l'autre. */
const reglagesGardes = () => {
  try {
    const lus = JSON.parse(localStorage.getItem(CLE_REGLAGES) ?? 'null')
    return lus && typeof lus === 'object' ? { ...REGLAGES_DEFAUT, ...lus } : REGLAGES_DEFAUT
  } catch {
    return REGLAGES_DEFAUT
  }
}

const garderReglages = (r) => {
  try {
    localStorage.setItem(CLE_REGLAGES, JSON.stringify(r))
  } catch {
    // Stockage indisponible (navigation privée) : réglages perdus à la fermeture.
  }
}

const MODES = [{ valeur: 'plus', libelle: 'Les plus écoutés' }, { valeur: 'signature', libelle: 'Signature' }]
const ORDRES = [{ valeur: 'vecu', libelle: 'Vécu' }, { valeur: 'score', libelle: 'Score' }, { valeur: 'tempo', libelle: 'Tempo' }]
const TAILLES = [{ valeur: 20, libelle: '20' }, { valeur: 30, libelle: '30' }, { valeur: 50, libelle: '50' }]

const PHRASE_MODE = {
  signature: 'Ce que tu as écouté plus que d\'habitude ce mois-là : tes éternels favoris ne prennent pas toute la place.',
  plus: 'Les titres que tu as le plus écoutés ce mois-là.',
}

const ligneSx = {
  display: 'flex', alignItems: 'center', gap: space[12], minHeight: '56px', px: space[16], py: space[8],
  '& + &': { borderTop: '1px solid var(--line)' },
}

const blocSx = { ...ligneSx, flexDirection: 'column', alignItems: 'stretch', gap: space[8], py: space[12] }

const LigneReglage = ({ libelle, sous, children }) => (
  <Boite sx={ligneSx}>
    <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <Texte variant="corps">{libelle}</Texte>
      {sous && <Texte variant="legende" sx={{ color: 'muted' }}>{sous}</Texte>}
    </Boite>
    {children}
  </Boite>
)

/**
 * Créateur de la playlist d'un mois (lot M3, variante A choisie le 17 décembre
 * 2026) : mois et ses flèches, réglages, puis l'aperçu (une croix retire un titre,
 * le suivant prend sa place) et « Créer sur Spotify » (ou « Mettre à jour » si la
 * playlist du mois existe déjà) dans la barre du bas. Score et sélection calculés
 * sur l'appareil (playlist.js) ; un changement de réglage est immédiat.
 */
const PlaylistMois = () => {
  const params = useParams()
  const navigate = useAppNavigate()
  const location = useLocation()
  const aujourdhui = aujourdhuiParis()
  const mois = moisDepuisAdresse(params.mois) ?? `${aujourdhui.slice(0, 7)}-01`
  const [reglages, setReglages] = useState(reglagesGardes)
  const [retires, setRetires] = useState({})
  const [etat, setEtat] = useState({ status: 'loading', essai: 0, donnees: null, mois: null, moisEchec: null })
  const attente = useFinAttente(etat.status === 'loading')
  const lecture = useRef(0)
  const creation = useAction({
    attente: 'Création de ta playlist sur Spotify',
    duree: DUREES.playlistMeloflow,
    echec: 'Ta playlist n\'a pas pu être créée sur Spotify. Réessaie.',
  })

  // Candidats du mois : barre au premier chargement, puis l'ancien mois reste
  // affiché, estompé, jusqu'à la réponse ; seule la dernière demande compte. Un mois en
  // échec (moisEchec) montre sa carte « Réessayer » à la place de l'ancien.
  useEffect(() => {
    const numero = ++lecture.current
    let annule = false
    lireCandidatsBruts(mois).then(
      (brut) => {
        if (annule || numero !== lecture.current) return
        const donnees = lireCandidats(brut)
        if (!donnees) console.error('[meloflow] candidats illisibles')
        setEtat((e) => (donnees ? { ...e, status: 'ready', donnees, mois, moisEchec: null } : { ...e, status: 'error', moisEchec: mois }))
      },
      (err) => {
        console.error('[meloflow] candidats :', err)
        if (!annule && numero === lecture.current) setEtat((e) => ({ ...e, status: 'error', moisEchec: mois }))
      },
    )
    return () => { annule = true }
  }, [mois, etat.essai])

  const changerReglages = (champs) => {
    const suivants = { ...reglages, ...champs }
    setReglages(suivants)
    garderReglages(suivants)
  }

  const donnees = etat.donnees
  const retiresDuMois = useMemo(() => retires[mois] ?? [], [retires, mois])
  const notes = useMemo(() => (donnees ? noter(donnees, reglages.mode) : []), [donnees, reglages.mode])
  const genresMois = useMemo(() => (donnees ? genresDuMois(donnees.candidats) : []), [donnees])
  // Genres gardés qui existent ce mois-ci : un genre absent filtrerait tout.
  const genresChoisis = useMemo(
    () => (reglages.genres ?? []).filter((g) => genresMois.includes(g)),
    [reglages.genres, genresMois],
  )
  const titres = useMemo(() => (donnees ? selectionner(notes, { ...reglages, genres: genresChoisis }, {
    retires: retiresDuMois,
    precedente: donnees.precedente?.titres ?? [],
  }) : []), [notes, reglages, genresChoisis, donnees, retiresDuMois])

  const basculerGenre = (g) => changerReglages({
    genres: genresChoisis.includes(g) ? genresChoisis.filter((x) => x !== g) : [...genresChoisis, g],
  })

  const retour = () => (location.key === 'default' ? navigate('/', { replace: true, direction: 'back' }) : navigate(-1))
  const allerAuMois = (m) => navigate(`/playlist/${adresseDuMois(m)}`, { replace: true })
  const retirer = (id) => setRetires((r) => ({ ...r, [mois]: [...(r[mois] ?? []), id] }))

  const creer = async () => {
    if (creation.enCours || titres.length === 0) return
    const pochettes = pochettesDe(titres)
    const { ok, valeur } = await creation.lancer(async () => {
      const image = await dessinerPochette(pochettes, mois)
      return creerPlaylist({ mois, titres: titres.map((t) => t.id), pochettes, reglages: { ...reglages, genres: genresChoisis }, image })
    })
    if (!ok) return
    setEtat((e) => (e.donnees?.mois === mois ? {
      ...e,
      donnees: {
        ...e.donnees,
        playlist: { spotifyId: valeur.spotify_id, nom: valeur.nom, titres: titres.map((t) => t.id), reglages },
      },
    } : e))
    lirePlaylists().then((playlists) => majMagasin({ playlists }), (err) => console.error('[meloflow] playlists :', err))
  }

  if (attente.visible) {
    return (
      <>
        <EnTete titre="Playlist du mois" onBack={retour} />
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.candidatsMeloflow} {...attente} />
        </Boite>
      </>
    )
  }

  const { avant, apres } = donnees ? bornesMois(mois, aujourdhui, donnees) : {}
  const enLecture = etat.mois !== mois
  const choixMois = (
    <Boite sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <BoutonIcone label="Mois précédent" disabled={!avant} onClick={() => allerAuMois(moisVoisin(mois, -1))} sx={{ opacity: avant ? 1 : 0.25 }}>
        <ChevronRetour />
      </BoutonIcone>
      <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>{libellePeriode({ type: 'mois', debut: mois })}</Texte>
      <BoutonIcone label="Mois suivant" disabled={!apres} onClick={() => allerAuMois(moisVoisin(mois, 1))} sx={{ opacity: apres ? 1 : 0.25 }}>
        <ChevronDroit />
      </BoutonIcone>
    </Boite>
  )

  if (etat.status === 'error' && (!donnees || (enLecture && etat.moisEchec === mois))) {
    return (
      <>
        <EnTete titre="Playlist du mois" onBack={retour} />
        <Page>
          {donnees && choixMois}
          <CarteSysteme
            titre="Ce mois n'a pas pu être lu"
            phrase="Vérifie ta connexion, puis réessaie."
            bouton="Réessayer"
            onClick={() => setEtat((e) => ({ ...e, status: 'loading', essai: e.essai + 1 }))}
          />
        </Page>
      </>
    )
  }

  const existante = !enLecture ? donnees.playlist : null
  const vide = !enLecture && titres.length === 0
  const raison = vide ? 'Aucune écoute ni aucun like ce mois-là.' : undefined

  return (
    <>
      <EnTete titre="Playlist du mois" onBack={retour} />
      <Page bas={(
        <BarreBas phrase={raison}>
          {creation.enCours ? <BarreAttente place="barre" {...creation.barre} /> : (
            <Bouton pleineLargeur disabled={vide || enLecture} raisonDansBarre onClick={creer}>
              {existante ? 'Mettre à jour sur Spotify' : 'Créer sur Spotify'}
            </Bouton>
          )}
        </BarreBas>
      )}>
        {choixMois}

        <ControleSegmente options={MODES} valeur={reglages.mode} onChange={(mode) => changerReglages({ mode })} label="Sélection" />
        <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>{PHRASE_MODE[reglages.mode]}</Texte>
        <Carte sansMarge>
          {genresMois.length > 0 && (
            <Boite sx={blocSx}>
              <Boite sx={{ display: 'flex', justifyContent: 'space-between', gap: space[8] }}>
                <Texte variant="corps">Genres</Texte>
                <Texte variant="legende" sx={{ color: 'muted' }}>Genres du mois</Texte>
              </Boite>
              <Boite sx={{ display: 'flex', gap: space[8], overflowX: 'auto', mx: `-${space[16]}`, px: space[16], scrollbarWidth: 'none' }}>
                <PastilleACocher choisie={genresChoisis.length === 0} onClick={() => changerReglages({ genres: [] })}>Tous</PastilleACocher>
                {genresMois.map((g) => (
                  <PastilleACocher key={g} choisie={genresChoisis.includes(g)} onClick={() => basculerGenre(g)}>{nomGenre(g)}</PastilleACocher>
                ))}
              </Boite>
              <Texte variant="legende" sx={{ color: 'muted' }}>Un titre sans genre connu reste proposé.</Texte>
            </Boite>
          )}
          <LigneReglage libelle="Titres">
            <Boite sx={{ width: '170px' }}>
              <ControleSegmente options={TAILLES} valeur={reglages.taille} onChange={(taille) => changerReglages({ taille })} label="Titres" />
            </Boite>
          </LigneReglage>
          <Boite sx={blocSx}>
            <Texte variant="corps">Ordre</Texte>
            <ControleSegmente options={ORDRES} valeur={reglages.ordre} onChange={(ordre) => changerReglages({ ordre })} label="Ordre" />
            <Texte variant="legende" sx={{ color: 'muted' }}>{phraseOrdre(reglages.ordre, titres)}</Texte>
          </Boite>
          <LigneReglage libelle="2 titres max par artiste">
            <Interrupteur
              checked={reglages.maxArtiste}
              onChange={(_, v) => changerReglages({ maxArtiste: v })}
              aria-label="2 titres max par artiste"
            />
          </LigneReglage>
          <LigneReglage libelle="Sans les titres du mois d'avant" sous={phrasePrecedente(donnees.precedente)}>
            <Interrupteur
              checked={reglages.sansPrecedente && Boolean(donnees.precedente)}
              disabled={!donnees.precedente}
              onChange={(_, v) => changerReglages({ sansPrecedente: v })}
              aria-label="Sans les titres du mois d'avant"
            />
          </LigneReglage>
        </Carte>

        <Texte variant="titre-section" component="h2" sx={{ px: space[4], pt: space[8] }}>Aperçu</Texte>
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12], opacity: enLecture ? 0.5 : 1, transition: 'opacity 150ms' }}>
          <Boite sx={{ display: 'flex', gap: space[16], alignItems: 'center', px: space[4] }}>
            <Mosaique images={pochettesDe(titres)} mois={mois} taille={80} />
            <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: space[4] }}>
              <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>{nomPlaylist(mois)}</Texte>
              <Texte variant="secondaire" sx={{ color: 'muted' }}>{resumeSelection(titres)}</Texte>
              {existante && (
                <Appuyable
                  href={lienSpotify(existante.spotifyId)}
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
          {donnees.ecoutes === 0 && donnees.likes > 0 && !enLecture && (
            <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>
              Pas encore d&apos;écoute enregistrée ce mois-là : la sélection vient de tes likes.
            </Texte>
          )}
          {titres.length > 0 && (
            <Carte sansMarge>
              {titres.map((t) => (
                <Boite key={t.id} sx={ligneSx}>
                  <PochetteLecture titre={t} taille={40} />
                  <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <Texte variant="corps-fort" noWrap>{t.nom}</Texte>
                    <Texte variant="secondaire" noWrap sx={{ color: 'muted' }}>{sousLigne(t, reglages.ordre)}</Texte>
                  </Boite>
                  {t.etiquette && <Pastille variante="contour">{t.etiquette}</Pastille>}
                  <BoutonIcone label={`Retirer ${t.nom}`} onClick={() => retirer(t.id)} sx={{ color: 'muted', mr: '-10px' }}>
                    <Croix />
                  </BoutonIcone>
                </Boite>
              ))}
            </Carte>
          )}
        </Boite>
      </Page>
    </>
  )
}

export default PlaylistMois
