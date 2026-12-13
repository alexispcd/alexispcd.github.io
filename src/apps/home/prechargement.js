import { hasModule } from '../../lib/access'

// Ouverture de l'app sur l'Accueil : le bloc « Aujourd'hui » (son chunk et ses données)
// est lu sous la même FullScreenLoader que les droits, pour que l'Accueil arrive rempli
// au lieu de lancer une seconde barre. Les deux restent hors du chunk d'entrée.

// Au-delà, l'Accueil s'affiche quand même et le bloc finit sa lecture avec sa barre.
const PRECHARGEMENT_MAX_MS = 4000

let Bloc = null

/** Chunk du bloc ; le composant est gardé pour un rendu sans Suspense. */
export const importerBloc = () => import('./BlocAujourdhui').then((m) => {
  Bloc = m.default
  return m
})

/** Le composant du bloc s'il est déjà chargé, sinon null. */
export const blocCharge = () => Bloc

/** Préchargement de l'Accueil ; ne lève jamais (un échec laisse le bloc relire). */
export const prechargerAccueil = (userId, access) => {
  const training = hasModule(access, 'training')
  const renfo = hasModule(access, 'renfo')
  if (!training && !renfo) return Promise.resolve()
  const lecture = Promise.all([
    importerBloc(),
    import('./donneesAujourdhui').then((m) => m.chargerAujourdhui({ userId, training, renfo })),
  ]).catch((e) => console.error('[accueil] préchargement :', e))
  return Promise.race([lecture, new Promise((r) => { setTimeout(r, PRECHARGEMENT_MAX_MS) })])
}
