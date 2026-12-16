// Meloflow est une PWA séparée (/meloflow/, son propre manifeste et service worker) :
// ce descripteur ne sert qu'à l'attribuer depuis l'Administration et à l'ouvrir
// depuis l'Accueil, par une vraie navigation (externe), sans route dans le Cairn.
// `depuis=cairn` dit à Meloflow d'afficher le chevron de retour vers le Cairn.
const meloflow = {
  id: 'meloflow',
  name: 'Meloflow',
  description: 'Mes écoutes Spotify et la playlist de chaque mois',
  adminOnly: false,
  externe: true,
  path: '/meloflow/?depuis=cairn',
  logo: '/modules/meloflow.png', // logo de la liste des modules de l'Accueil (icône de l'app, précachée)
  routes: [],
}

export default meloflow
