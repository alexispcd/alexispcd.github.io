// Textes de la carte de collecte sur l'accueil de Meloflow, sans React.
// Testé par collecte.test.js.

const nombre = new Intl.NumberFormat('fr-FR')
const jourMois = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
const relatif = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })

const PAS = [['day', 86400], ['hour', 3600], ['minute', 60]]

/** « il y a 12 minutes », « hier »... par rapport à `maintenant` (ms). */
export const depuis = (iso, maintenant) => {
  const ecart = (new Date(iso).getTime() - maintenant) / 1000
  for (const [unite, secondes] of PAS) {
    if (Math.abs(ecart) >= secondes) return relatif.format(Math.round(ecart / secondes), unite)
  }
  return 'à l\'instant'
}

/** « 1 écoute », « 12 345 écoutes ». */
export const compter = (n, singulier, pluriel = `${singulier}s`) => `${nombre.format(n)} ${n > 1 ? pluriel : singulier}`

/**
 * Lignes de la carte de collecte, d'après la lecture de la base :
 * { ecoutes, premiere, likes, synchroLe, erreur }.
 * - chiffres : écoutes, puis likes, pour le bandeau.
 * - phrase : depuis quand, et la dernière mise à jour (ou l'attente du premier passage).
 * - erreur : la phrase d'échec de la dernière collecte, ou null.
 */
export const resumeCollecte = (etat, maintenant) => {
  const ecoutes = etat?.ecoutes ?? 0
  const likes = etat?.likes ?? 0
  const morceaux = []
  if (ecoutes > 0 && etat.premiere) morceaux.push(`Écoutes depuis le ${jourMois.format(new Date(etat.premiere))}.`)
  morceaux.push(etat?.synchroLe
    ? `Mis à jour ${depuis(etat.synchroLe, maintenant)}.`
    : 'Première collecte dans moins de 30 minutes.')
  return {
    ecoutes,
    likes,
    phrase: morceaux.join(' '),
    erreur: etat?.erreur ?? null,
  }
}

/** Bilan d'un import : { recues, ajoutees, ignorees } vers une phrase. */
export const bilanImport = ({ recues, ajoutees, ignorees }) => {
  const deja = Math.max(0, recues - ajoutees)
  const morceaux = [`${compter(ajoutees, 'écoute ajoutée', 'écoutes ajoutées')}.`]
  if (deja > 0) morceaux.push(`${compter(deja, 'déjà enregistrée', 'déjà enregistrées')}.`)
  if (ignorees > 0) morceaux.push(`${compter(ignorees, 'ligne ignorée', 'lignes ignorées')} (titres locaux ou illisibles).`)
  return morceaux.join(' ')
}

/**
 * Lignes « Classement » (titres classés par le modèle) et « Tempo » (BPM de
 * Deezer, avec l'avancement de la lecture) de la carte Enrichissement, depuis la
 * réponse de meloflow_enrichissement, ou null si elle est illisible.
 */
export const lignesEnrichissement = (brut) => {
  if (!brut || typeof brut !== 'object') return null
  const n = (v) => Number(v) || 0
  const sur = (trouves, total, nom) => `${nombre.format(trouves)} ${nom}${trouves > 1 ? 's' : ''} sur ${nombre.format(total)}`
  return {
    classement: sur(n(brut.titres_classes), n(brut.titres), 'titre'),
    tempo: n(brut.titres_lus) < n(brut.titres)
      ? `${compter(n(brut.titres_bpm), 'titre')}, lecture ${nombre.format(n(brut.titres_lus))} sur ${nombre.format(n(brut.titres))}`
      : sur(n(brut.titres_bpm), n(brut.titres), 'titre'),
  }
}
