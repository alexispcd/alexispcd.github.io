import { Bol, Calendrier, Liste } from '../ui/Icones'

// Onglets de Repas, dans l'ordre de la barre (routes du fragment).
export const ONGLETS = [
  { chemin: '/', libelle: 'Menus', Icone: Calendrier },
  { chemin: '/courses', libelle: 'Courses', Icone: Liste },
  { chemin: '/plats', libelle: 'Plats', Icone: Bol },
]
