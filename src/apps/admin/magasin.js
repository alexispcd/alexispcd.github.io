import { useEffect, useSyncExternalStore } from 'react'
import { listUsers } from '../../lib/admin'

// Comptes de l'Administration, partagés par la liste (/admin) et « Tous les comptes »
// (/admin/comptes) : passer de l'une à l'autre ne recharge pas. Relus à chaque arrivée
// dans l'Administration depuis une autre page (premier montage d'une des deux pages).
let etat = { status: 'loading', comptes: [] }
const abonnes = new Set()
let montees = 0

const poser = (suivant) => {
  etat = suivant
  abonnes.forEach((f) => f())
}

const charger = () => {
  poser({ status: 'loading', comptes: [] })
  listUsers().then(
    (comptes) => poser({ status: 'ready', comptes }),
    (err) => {
      console.error('[admin] chargement des comptes :', err)
      poser({ status: 'error', comptes: [] })
    },
  )
}

/** Change la liste chargée : `fn(comptes)` rend la nouvelle liste. */
export const changerComptes = (fn) => poser({ ...etat, comptes: fn(etat.comptes) })

/** Relit la liste sans repasser par l'attente ; un échec garde ce qui est affiché. */
export const relireComptes = async () => {
  const comptes = await listUsers()
  poser({ status: 'ready', comptes })
}

const abonner = (f) => {
  abonnes.add(f)
  return () => abonnes.delete(f)
}

/** { status: 'loading' | 'ready' | 'error', comptes, reessayer } */
export const useComptes = () => {
  const courant = useSyncExternalStore(abonner, () => etat)

  useEffect(() => {
    // Premier montage d'une page de l'Administration : la liste est relue. Passer de
    // /admin à /admin/comptes garde une page montée pendant la transition, le compteur
    // ne retombe pas à zéro.
    montees += 1
    if (montees === 1) charger()
    return () => {
      // Le démontage de l'ancienne page passe après le montage de la nouvelle.
      queueMicrotask(() => { montees -= 1 })
    }
  }, [])

  return { ...courant, reessayer: charger }
}
