import { Curseurs, Graphique, Playlist } from '../ui/Icones'

// Onglets de Meloflow, dans l'ordre de la barre (routes du fragment). Choix
// d'Alexis du 17 décembre 2026 : Playlists, Stats, Réglages.
export const ONGLETS = [
  { chemin: '/', libelle: 'Playlists', Icone: Playlist },
  { chemin: '/stats', libelle: 'Stats', Icone: Graphique },
  { chemin: '/reglages', libelle: 'Réglages', Icone: Curseurs },
]
