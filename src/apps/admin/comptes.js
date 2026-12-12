import { formatShortDay, jourLocal } from '../../lib/dates.js'

// Désactivation : bannissement de 876000 h (admin-users/index.ts, BAN_FOREVER). La date
// de désactivation se déduit de la fin du bannissement, sans colonne en plus.
const BAN_MS = 876000 * 3600 * 1000

const jour = (horodatage) => formatShortDay(jourLocal(horodatage))

/** « Côtes et Training », « Côtes, Renfo et Training ». */
export const listeFr = (noms) => (noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`)

const parEmail = (a, b) => (a.email ?? '').localeCompare(b.email ?? '')

/** Comptes du plus récemment connecté au plus ancien, puis les jamais connectés par e-mail. */
export const parConnexion = (comptes) => [
  ...comptes.filter((c) => c.last_sign_in_at).sort((a, b) => b.last_sign_in_at.localeCompare(a.last_sign_in_at)),
  ...comptes.filter((c) => !c.last_sign_in_at).sort(parEmail),
]

/** Comptes dont l'e-mail contient la recherche (sans casse ni espaces autour), dans l'ordre de parConnexion. */
export const rechercher = (comptes, texte) => {
  const q = texte.trim().toLowerCase()
  return parConnexion(comptes).filter((c) => (c.email ?? '').toLowerCase().includes(q))
}

/** Colonne Connexion du tableau : « mar 8 déc », ou un tiret pour un compte jamais connecté. */
export const colonneConnexion = (compte) => (compte.last_sign_in_at ? jour(compte.last_sign_in_at) : '-')

/** Étiquette d'état d'une ligne de la liste, seulement quand il y a lieu. */
export const etiquetteLigne = (compte, moi) => {
  if (compte.disabled) return 'Désactivé'
  if (!compte.last_sign_in_at) return 'Jamais connecté'
  if (compte.id === moi) return 'Toi'
  return null
}

/** Pastilles de la fiche : { texte, pleine }. Jamais le nom d'un service. */
export const pastillesFiche = (compte, moi) => [
  compte.id === moi && { texte: 'Toi', pleine: true },
  compte.role === 'admin' && { texte: 'Admin', pleine: true },
  compte.disabled && { texte: 'Désactivé', pleine: false },
  !compte.last_sign_in_at && { texte: 'Jamais connecté', pleine: false },
  compte.sources?.length > 0
    ? { texte: compte.sources.length > 1 ? 'Sources connectées' : 'Source connectée', pleine: true }
    : { texte: 'Aucune source', pleine: false },
].filter(Boolean)

/** « Créé le mar 9 juin · dernière connexion jeu 8 oct », ou « … · jamais connecté ». */
export const phraseDates = (compte) => {
  const cree = `Créé le ${jour(compte.created_at)}`
  return compte.last_sign_in_at
    ? `${cree} · dernière connexion ${jour(compte.last_sign_in_at)}`
    : `${cree} · jamais connecté`
}

/** « Désactivé depuis le jeu 10 déc », ou null si le compte est actif ou la date inconnue. */
export const phraseDesactivation = (compte) => {
  if (!compte.disabled || !compte.banned_until) return null
  const fin = new Date(compte.banned_until).getTime()
  if (Number.isNaN(fin)) return null
  return `Désactivé depuis le ${jour(new Date(fin - BAN_MS).toISOString())}`
}

/** Noms des modules d'un compte, dans l'ordre des modules attribuables. */
export const nomsModules = (ids, attribuables) => attribuables.filter((m) => ids.includes(m.id)).map((m) => m.name)

export const titreDesactivation = (compte) =>
  `Désactiver ${compte.email} ? Il ne pourra plus se connecter. Ses modules sont gardés, tu pourras le réactiver.`

export const titreSuppression = (compte, attribuables) => {
  const noms = nomsModules(compte.modules, attribuables)
  const acces = noms.length ? `Il perd l'accès à ${listeFr(noms)}.` : 'Il n\'a aucun module.'
  return `Supprimer ${compte.email} ? ${acces} Ses données sont effacées. Cette action est définitive.`
}

/** Nombre de modules qui diffèrent entre deux listes. */
export const nombreChangements = (avant, apres) =>
  avant.filter((id) => !apres.includes(id)).length + apres.filter((id) => !avant.includes(id)).length

export const phraseChangements = (n) => (n > 1 ? `${n} changements en attente` : '1 changement en attente')

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const emailValide = (texte) => EMAIL_RE.test(texte.trim())
