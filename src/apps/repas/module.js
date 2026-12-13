import RestaurantMenu from '@mui/icons-material/RestaurantMenu'

// Repas est une PWA séparée (/repas/, son propre manifeste et service worker) :
// ce descripteur ne sert qu'à l'attribuer depuis l'Administration et à l'ouvrir
// depuis l'Accueil, par une vraie navigation (externe), sans route dans le Cairn.
// `depuis=cairn` dit à Repas d'afficher le chevron de retour vers le Cairn.
const repas = {
  id: 'repas',
  name: 'Repas',
  description: 'Menus de la semaine et liste de courses',
  adminOnly: false,
  externe: true,
  icon: RestaurantMenu,
  path: '/repas/?depuis=cairn',
  logo: '/modules/repas.png', // logo de la liste des modules de l'Accueil (icône de l'app, précachée)
  routes: [],
}

export default repas
