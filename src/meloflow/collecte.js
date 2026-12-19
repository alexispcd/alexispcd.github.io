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

const majuscule = (t) => t.charAt(0).toLocaleUpperCase('fr-FR') + t.slice(1)

/** « 1 écoute », « 12 345 écoutes ». */
export const compter = (n, singulier, pluriel = `${singulier}s`) => `${nombre.format(n)} ${n > 1 ? pluriel : singulier}`

/**
 * Lignes de la carte de collecte, d'après la lecture de la base :
 * { ecoutes, premiere, likes, synchroLe, erreur }.
 * - chiffres : écoutes, puis likes, pour le bandeau.
 * - phrase : depuis quand, et la dernière mise à jour (ou l'attente du premier passage).
 * - maj : la dernière mise à jour seule (« Il y a 30 minutes »), pour Réglages.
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
    maj: etat?.synchroLe ? majuscule(depuis(etat.synchroLe, maintenant)) : 'Dans moins de 30 minutes',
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
 * Valeurs « Titres classés » (par le modèle) et « Tempo connu » (BPM de Deezer)
 * de la page Réglages (variante A du 19 décembre 2026), depuis la
 * réponse de meloflow_enrichissement, ou null si elle est illisible.
 */
export const lignesEnrichissement = (brut) => {
  if (!brut || typeof brut !== 'object') return null
  const n = (v) => Number(v) || 0
  return {
    classement: `${nombre.format(n(brut.titres_classes))} sur ${nombre.format(n(brut.titres))}`,
    tempo: compter(n(brut.titres_bpm), 'titre'),
  }
}
