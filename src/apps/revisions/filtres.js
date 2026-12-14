/** Nombre de groupes filtrés (thème, type, angle). */
export const nombreFiltres = (filters) =>
  [filters.themes, filters.types, filters.angles].filter((g) => g.length > 0).length
