import { Curseurs, Graphique, Note, Playlist } from '../ui/Icones'

// Onglets de Meloflow, dans l'ordre de la barre (routes du fragment). Choix
// d'Alexis du 17 décembre 2026 (Playlists, Stats, Réglages), puis Titres le 18
// décembre 2026.
export const ONGLETS = [
  { chemin: '/', libelle: 'Playlists', Icone: Playlist },
  { chemin: '/titres', libelle: 'Titres', Icone: Note },
  { chemin: '/stats', libelle: 'Stats', Icone: Graphique },
  { chemin: '/reglages', libelle: 'Réglages', Icone: Curseurs },
]
