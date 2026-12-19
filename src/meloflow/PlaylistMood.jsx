import { useMemo, useState } from 'react'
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
import Curseur from '../ui/Curseur'
import Appuyable from '../ui/Appuyable'
import { Croix, LienExterne } from '../ui/Icones'
import { useAction } from '../ui/useAction'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import EnTete from './EnTete'
import PochetteLecture from './Lecture'
import EchecTitres from './EchecTitres'
import ChoixCriteres from './ChoixCriteres'
import { useReserve } from './useReserve'
import { creerPlaylistMood, lireMoods } from './collecteApi'
import { majMagasin, useMagasin } from './magasin'
import { dessinerPochette } from './pochette'
import { lienSpotify } from './playlist'
import { MOMENTS, entreeDe } from './criteres'
import {
  comptes, moodsTries, nomEntree, nomsArtistes, pochettesDe, reglagesDeDepart, resumeMood, selectionner,
} from './moods'

const TAILLES = [{ valeur: 20, libelle: '20' }, { valeur: 40, libelle: '40' }, { valeur: 60, libelle: '60' }]
const ORDRES = [{ valeur: 'montee', libelle: 'Montée' }, { valeur: 'melange', libelle: 'Mélangé' }]

const cleReglages = (id) => `meloflow-reglages-mood2-${id}`

/** Réglages d'une entrée : gardés sur l'appareil, sinon ceux de sa playlist, sinon de départ. */
const reglagesDe = (id, existante) => {
  const defaut = reglagesDeDepart(id)
  try {
    const lus = JSON.parse(localStorage.getItem(cleReglages(id)) ?? 'null')
    if (lus && typeof lus === 'object') return { ...defaut, ...lus }
  } catch {
    // Stockage illisible : réglages de la playlist ou de départ.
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

/**
 * Créateur d'une playlist de mood ou de moment (`#/mood/:id`, maquette validée le
 * 18 décembre 2026, revue avec moins de pastilles) : moods et moments choisis en
 * pastilles avec un « + » qui ouvre la liste (titre d'un des moods ; moments :
 * « Tous » ou un des choisis), plage d'énergie, taille et ordre, puis l'aperçu (une croix
 * retire un titre, le suivant prend sa place ; « Autre sélection » rebat les
 * préférés) et « Créer sur Spotify » ou « Mettre à jour sur Spotify ». Seuls les
 * titres classés entrent. Tout se calcule sur l'appareil (moods.js).
 */
const PlaylistMoodPage = ({ id }) => {
  const entree = entreeDe(id)
  const navigate = useAppNavigate()
  const location = useLocation()
  const { moods: playlists } = useMagasin()
  const { reserve, attente, echec, relire } = useReserve()
  const existante = (playlists ?? []).find((p) => p.mood === id) ?? null
  const [reglages, setReglages] = useState(() => reglagesDe(id, existante))
  const [retires, setRetires] = useState([])
  const [graine, setGraine] = useState(0)
  const creation = useAction({
    attente: 'Création de ta playlist sur Spotify',
    duree: DUREES.playlistMeloflow,
    echec: 'Ta playlist n\'a pas pu être créée sur Spotify. Réessaie.',
  })

  const changer = (champs) => {
    const suivants = { ...reglages, ...champs }
    setReglages(suivants)
    garder(id, suivants)
  }

  // Moods et moments proposés : ceux qui ont des titres (les plus présents d'abord), et ceux déjà choisis.
  const proposes = useMemo(() => {
    if (!reserve) return { moods: [], moments: [] }
    const c = comptes(reserve)
    return {
      moods: moodsTries(reserve).filter((m) => c.moods.has(m.id) || reglages.moods.includes(m.id)),
      moments: MOMENTS.filter((m) => c.moments.has(m.id) || reglages.moments.includes(m.id)),
    }
  }, [reserve, reglages.moods, reglages.moments])
  const titres = useMemo(
    () => (reserve ? selectionner(reserve, reglages, { retires, graine }) : []),
    [reserve, reglages, retires, graine],
  )

  const retour = () => (location.key === 'default' ? navigate('/', { replace: true, direction: 'back' }) : navigate(-1))

  if (!entree) {
    return (
      <>
        <EnTete titre="Playlist" onBack={retour} />
        <Page>
          <CarteSysteme titre="Cette playlist n'existe plus" phrase="Reviens aux playlists pour en choisir une." bouton="Retour" onClick={retour} />
        </Page>
      </>
    )
  }

  if (attente.visible) {
    return (
      <>
        <EnTete titre={entree.nom} onBack={retour} />
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.reserveMeloflow} {...attente} />
        </Boite>
      </>
    )
  }

  if (echec) {
    return (
      <>
        <EnTete titre={entree.nom} onBack={retour} />
        <Page>
          <EchecTitres onReessayer={relire} />
        </Page>
      </>
    )
  }

  const vide = titres.length === 0

  const creer = async () => {
    if (creation.enCours || vide) return
    const pochettes = pochettesDe(titres)
    const { ok } = await creation.lancer(async () => {
      const image = await dessinerPochette(pochettes, [entree.nom, 'Meloflow'])
      return creerPlaylistMood({ mood: id, titres: titres.map((t) => t.id), pochettes, reglages, image })
    })
    if (!ok) return
    lireMoods().then((liste) => majMagasin({ moods: liste }), (err) => console.error('[meloflow] moods :', err))
  }

  return (
    <>
      <EnTete titre={entree.nom} onBack={retour} />
      <Page bas={(
        <BarreBas phrase={vide ? 'Aucun titre avec ces réglages.' : undefined}>
          {creation.enCours ? <BarreAttente place="barre" {...creation.barre} /> : (
            <Bouton pleineLargeur disabled={vide} raisonDansBarre onClick={creer}>
              {existante ? 'Mettre à jour sur Spotify' : 'Créer sur Spotify'}
            </Bouton>
          )}
        </BarreBas>
      )}>
        <Carte sx={{ gap: space[8] }}>
          <ChoixCriteres titre="Moods" options={proposes.moods} choisis={reglages.moods} onChange={(moods) => changer({ moods })} />
          <Boite sx={{ pt: space[8] }}>
            <ChoixCriteres titre="Moments" options={proposes.moments} choisis={reglages.moments} vide="Tous" onChange={(moments) => changer({ moments })} />
          </Boite>
          <Texte variant="corps-fort" sx={{ pt: space[8] }}>Énergie</Texte>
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
            <Texte variant="legende" sx={{ color: 'muted' }}>Calme</Texte>
            <Texte variant="legende" sx={{ color: 'muted' }}>Intense</Texte>
          </Boite>
        </Carte>

        <Carte sansMarge>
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
        {!vide && (
          <Boite sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: space[4] }}>
            <Texte variant="secondaire" sx={{ color: 'muted' }}>{resumeMood(titres)}</Texte>
            {existante && (
              <Appuyable
                href={lienSpotify(existante.spotify_id)}
                target="_blank"
                rel="noopener"
                aria-label={`Ouvrir ${nomEntree(id)} dans Spotify`}
                sx={{ gap: space[4], color: 'ink', fontWeight: 600 }}
              >
                <Texte variant="secondaire" sx={{ fontWeight: 600 }}>Spotify</Texte>
                <LienExterne taille={16} />
              </Appuyable>
            )}
          </Boite>
        )}
        {!vide && (
          <Carte sansMarge>
            {titres.map((t) => (
              <Boite key={t.id} sx={ligneSx}>
                <PochetteLecture titre={t} taille={42} />
                <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <Texte variant="corps-fort" noWrap>{t.nom}</Texte>
                  <Texte variant="secondaire" noWrap sx={{ color: 'muted' }}>{nomsArtistes(t)}</Texte>
                </Boite>
                <BoutonIcone label={`Retirer ${t.nom}`} onClick={() => setRetires((r) => [...r, t.id])} sx={{ color: 'muted', mr: '-10px' }}>
                  <Croix />
                </BoutonIcone>
              </Boite>
            ))}
          </Carte>
        )}
      </Page>
    </>
  )
}

/** Une page neuve par entrée : réglages, retraits et graine ne passent pas d'une entrée à l'autre. */
const PlaylistMood = () => {
  const { id } = useParams()
  return <PlaylistMoodPage key={id} id={id} />
}

export default PlaylistMood
