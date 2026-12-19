import { Courbe, Disque, Onde, RoueCrantee } from '../ui/Icones'

// Onglets de Meloflow, dans l'ordre de la barre (routes du fragment). Choix
// d'Alexis du 17 décembre 2026 (Playlists, Stats, Réglages), puis Titres le 18
// décembre 2026. Icônes choisies le 19 décembre 2026.
export const ONGLETS = [
  { chemin: '/', libelle: 'Playlists', Icone: Onde },
  { chemin: '/titres', libelle: 'Titres', Icone: Disque },
  { chemin: '/stats', libelle: 'Stats', Icone: Courbe },
  { chemin: '/reglages', libelle: 'Réglages', Icone: RoueCrantee },
]
