// Rejeu de la file d'écritures faites hors ligne (pur, testé par rejouer.test.js).

/** Insertion déjà faite (la réponse s'était perdue) : la ligne existe, rien à refaire. */
const dejaFaite = (op, err) => op.action === 'insert' && err?.code === '23505'

/**
 * Envoie les opérations dans l'ordre. Un échec réseau arrête tout : cette opération
 * et les suivantes restent dans la file. Un refus du serveur abandonne l'opération
 * (la relecture remettra l'écran d'accord avec la base) et passe à la suivante.
 * Renvoie { restantes, abandonnees }.
 */
export const rejouer = async (file, executer, estErreurReseau) => {
  let abandonnees = 0
  for (let i = 0; i < file.length; i += 1) {
    try {
      await executer(file[i])
    } catch (err) {
      if (estErreurReseau(err)) return { restantes: file.slice(i), abandonnees }
      if (!dejaFaite(file[i], err)) {
        console.error('[repas] opération abandonnée', file[i], err)
        abandonnees += 1
      }
    }
  }
  return { restantes: [], abandonnees }
}
