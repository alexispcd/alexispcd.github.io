// Ordre des tâches dans un jour (colonne `position`, plus petite en haut). TypeScript
// pur, importé aussi par le front de Tâches. Une tâche arrivée sur un jour prend
// l'instant de son arrivée, donc la dernière place.

export interface Placee {
  id: string
  position: number
}

/**
 * Position pour poser une tâche juste devant `avant` dans `voisines` (les autres tâches
 * du jour, triées par position) : au milieu entre `avant` et celle qui la précède, ou
 * une unité au-dessus de la première. `avant` null ou absent du jour : une unité après
 * la dernière (0 dans un jour vide).
 */
export const positionEntre = (voisines: Placee[], avant: string | null): number => {
  const i = avant === null ? -1 : voisines.findIndex((t) => t.id === avant)
  if (i === -1) return voisines.length === 0 ? 0 : voisines[voisines.length - 1].position + 1
  if (i === 0) return voisines[0].position - 1
  return (voisines[i - 1].position + voisines[i].position) / 2
}
