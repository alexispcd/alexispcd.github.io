import { createContext, useContext, useId, useLayoutEffect } from 'react'

// Titre de la page courante du Cairn, posé par App.jsx (handle.title, ou titreBarre
// et sousTitre de setHeaderActions) : `{ titre, sousTitre, signaler }`. `signaler(id,
// visible)` dit à la barre du haut si le grand titre d'une page est à l'écran ; tant
// qu'aucun grand titre n'est visible, la barre montre le titre en capsule. Absent
// dans Tâches et Repas : leur barre montre toujours la capsule.
export const TitreCtx = createContext(null)

export const useTitrePage = () => useContext(TitreCtx)

// Suivi des grands titres à l'écran, hors état React : un GrandTitre se signale
// visible dès son montage (useLayoutEffect, avant le premier affichage), puis son
// IntersectionObserver corrige. Ainsi la capsule n'apparaît pas un instant à
// l'arrivée sur une page. `lire()` : vrai si au moins un grand titre est visible.
export const creerSuiviTitres = () => {
  const visibles = new Set()
  const abonnes = new Set()
  return {
    signaler: (id, visible) => {
      if (visibles.has(id) === visible) return
      if (visible) visibles.add(id)
      else visibles.delete(id)
      abonnes.forEach((fn) => fn())
    },
    abonner: (fn) => {
      abonnes.add(fn)
      return () => abonnes.delete(fn)
    },
    lire: () => visibles.size > 0,
  }
}

// Pendant le chargement d'une page (BarreAttente `page`), son grand titre n'est pas
// encore là : sans ce masque, la barre montrerait la capsule du titre jusqu'à
// l'arrivée du contenu. `actif` vrai : la capsule reste cachée.
export const useMasquerCapsule = (actif) => {
  const signaler = useContext(TitreCtx)?.signaler
  const id = useId()
  useLayoutEffect(() => {
    if (!signaler || !actif) return undefined
    signaler(id, true)
    return () => signaler(id, false)
  }, [signaler, actif, id])
}
