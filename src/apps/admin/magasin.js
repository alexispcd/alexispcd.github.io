import { useEffect, useSyncExternalStore } from 'react'
import { listUsers } from '../../lib/admin'

// Comptes de l'Administration, relus à chaque arrivée sur la page.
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
    // Premier montage : la liste est relue (un seul chargement en StrictMode, où le
    // démontage passe en microtâche après le second montage).
    montees += 1
    if (montees === 1) charger()
    return () => {
      // Le démontage de l'ancienne page passe après le montage de la nouvelle.
      queueMicrotask(() => { montees -= 1 })
    }
  }, [])

  return { ...courant, reessayer: charger }
}
