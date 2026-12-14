import { createContext, useContext } from 'react'

// Titre de la page courante du Cairn, posé par App.jsx (handle.title, ou titreBarre
// et sousTitre de setHeaderActions) : `{ titre, sousTitre, signaler }`. `signaler(id,
// visible)` dit à la barre du haut si le grand titre d'une page est à l'écran ; tant
// qu'aucun grand titre n'est visible, la barre montre le titre en capsule. Absent
// dans Tâches et Repas : leur barre montre toujours la capsule.
export const TitreCtx = createContext(null)

export const useTitrePage = () => useContext(TitreCtx)
