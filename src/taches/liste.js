import { getTaches } from './donnees'
import { aujourdhuiLocal } from './jours'

// Dernière liste lue, gardée le temps de la session : revenir sur l'accueil la montre
// tout de suite, puis la relit sans barre.
export const gardee = { taches: null }

export const lireTaches = () => getTaches(aujourdhuiLocal())

/**
 * Lecture lancée à l'ouverture de l'app, pendant celle des droits (App.jsx) : l'accueil
 * s'affiche avec ses tâches sous la même barre d'attente. Ne lève jamais ; un échec
 * laisse l'accueil charger lui-même.
 */
export const prechargerTaches = () => lireTaches().then(
  (taches) => { gardee.taches = taches },
  (err) => console.error('[taches] préchargement', err),
)
