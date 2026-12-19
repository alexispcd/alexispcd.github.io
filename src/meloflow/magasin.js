import { useSyncExternalStore } from 'react'
import { lireAccueil, reprendreConnexion } from './spotify'
import { lireReserveBrute } from './collecteApi'
import { avecClasse, lireReserve } from './moods'
import { prechargerImages } from './images'

// État partagé par les trois onglets de Meloflow : connexion Spotify, collecte,
// statistiques de la période gardée, playlists créées (du mois et de mood) et
// réserve des moods (lue à la demande). Lu une fois sous la barre
// d'ouverture (prechargerConnexion), repris ici, relu au retour au premier plan.

let etat = { status: 'loading', statut: null, collecte: null, stats: null, playlists: null, moods: null, reserve: null }
let lecture = null
let lectureReserve = null
const abonnes = new Set()

const poser = (suivant) => {
  etat = suivant
  abonnes.forEach((f) => f())
}

/** Oublie tout (changement de compte) : la prochaine lecture repart de zéro. */
export const oublier = () => {
  lecture = null
  lectureReserve = null
  poser({ status: 'loading', statut: null, collecte: null, stats: null, playlists: null, moods: null, reserve: null })
}

/** Change une partie de l'état : objet ou fonction de l'état courant. */
export const majMagasin = (champs) => poser({ ...etat, ...(typeof champs === 'function' ? champs(etat) : champs) })

/**
 * Lit tout, avec la barre de chargement (status loading). Une seule lecture à la
 * fois ; la première reprend le préchargement de l'ouverture.
 */
export const charger = () => {
  if (lecture) return lecture
  if (etat.status !== 'loading') poser({ ...etat, status: 'loading' })
  lecture = (reprendreConnexion() ?? lireAccueil()).then((r) => {
    lecture = null
    if (r.erreur) {
      console.error('[meloflow] connexion :', r.erreur)
      poser({ ...etat, status: 'error' })
    } else {
      poser({ ...etat, ...r, status: 'ready' })
    }
  })
  return lecture
}

/** Relit sans barre (retour au premier plan) : un échec garde ce qui est affiché. */
export const relireSansBarre = async () => {
  const r = await lireAccueil()
  if (r.erreur || etat.status !== 'ready') return
  majMagasin((e) => ({
    statut: r.statut,
    collecte: r.collecte ?? e.collecte,
    stats: r.stats ?? e.stats,
    playlists: r.playlists ?? e.playlists,
    moods: r.moods ?? e.moods,
  }))
}

/**
 * Réserve de titres (avec leur classement), lue une fois à la
 * demande puis gardée pour la session. Un échec est levé et la lecture pourra
 * être relancée.
 */
export const chargerReserve = () => {
  if (etat.reserve) return Promise.resolve(etat.reserve)
  if (lectureReserve) return lectureReserve
  lectureReserve = lireReserveBrute().then((brut) => {
    const titres = lireReserve(brut)
    if (!titres) throw new Error('Réserve illisible')
    // Pochettes du premier écran de l'onglet Titres (les plus écoutés d'abord).
    return prechargerImages(titres.map((t) => t.image)).then(() => {
      majMagasin({ reserve: titres })
      return titres
    })
  }).finally(() => { lectureReserve = null })
  return lectureReserve
}

/** Classement d'un titre changé à la main : la réserve gardée suit. */
export const majClasse = (id, classe) => {
  if (etat.reserve) majMagasin({ reserve: avecClasse(etat.reserve, id, classe) })
}

const abonner = (f) => {
  abonnes.add(f)
  return () => abonnes.delete(f)
}

export const useMagasin = () => useSyncExternalStore(abonner, () => etat)
