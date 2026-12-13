/**
 * Glisser d'une tâche (pur) : pendant le glisser, l'ordre affiché vit dans un objet
 * `{ [jour]: [id, ...] }` ; une tâche passe d'un jour à l'autre au survol, se range
 * dans son jour au lâcher, et sa place finale devient le point de dépôt `{ jour,
 * avant }` envoyé à `deplacer` (avant : id de la tâche qui la suit, null en dernier).
 */

const PREFIXE = 'jour:'

/** Id de la cible d'un jour (carte du jour, aussi quand elle est vide). */
export const idJour = (jour) => `${PREFIXE}${jour}`
export const estIdJour = (id) => typeof id === 'string' && id.startsWith(PREFIXE)

/** Ordre affiché des sections de l'accueil. */
export const ordreDe = (sections) => Object.fromEntries(sections.map((s) => [s.jour, s.taches.map((t) => t.id)]))

/** Jour d'une tâche ou d'une cible de jour dans l'ordre, null si inconnue. */
export const jourDe = (ordre, id) => {
  if (estIdJour(id)) {
    const jour = id.slice(PREFIXE.length)
    return jour in ordre ? jour : null
  }
  return Object.keys(ordre).find((j) => ordre[j].includes(id)) ?? null
}

/** La tâche `id` posée dans `jour` à `index` (borné), retirée de son jour d'avant. */
export const placer = (ordre, id, jour, index) => {
  const suite = {}
  for (const [j, ids] of Object.entries(ordre)) suite[j] = ids.filter((x) => x !== id)
  const liste = suite[jour] ?? []
  const i = Math.max(0, Math.min(index, liste.length))
  suite[jour] = [...liste.slice(0, i), id, ...liste.slice(i)]
  return suite
}

/**
 * Survol : la tâche passe dans le jour de la cible, devant elle (ou derrière si le
 * doigt est sous son milieu, `dessous`), en dernier sur la carte d'un jour. Dans son
 * propre jour, rien ne change ici (le tri du jour s'en charge).
 */
export const survoler = (ordre, id, cible, dessous = false) => {
  const de = jourDe(ordre, id)
  const vers = jourDe(ordre, cible)
  if (!de || !vers || de === vers) return ordre
  const index = estIdJour(cible) ? ordre[vers].length : ordre[vers].indexOf(cible) + (dessous ? 1 : 0)
  return placer(ordre, id, vers, index)
}

/** Lâcher : dans son jour, la tâche prend la place de la cible. */
export const lacher = (ordre, id, cible) => {
  const jour = jourDe(ordre, id)
  if (!jour || !cible || cible === id || estIdJour(cible) || jourDe(ordre, cible) !== jour) return ordre
  return placer(ordre, id, jour, ordre[jour].indexOf(cible))
}

/** Place d'une tâche dans l'ordre : `{ jour, avant }`, null si absente. */
export const placeDe = (ordre, id) => {
  const jour = jourDe(ordre, id)
  if (!jour) return null
  const ids = ordre[jour]
  return { jour, avant: ids[ids.indexOf(id) + 1] ?? null }
}

/** Point de dépôt à envoyer : null s'il ne change pas la place de départ. */
export const depotFinal = (depart, arrivee) => (
  !arrivee || (depart && depart.jour === arrivee.jour && depart.avant === arrivee.avant) ? null : arrivee
)
