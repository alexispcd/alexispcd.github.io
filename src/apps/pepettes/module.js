import MapIcon from '@mui/icons-material/Map'

// Pepettes est une PWA séparée (/pepettes/, son propre manifeste et service worker) :
// ce descripteur ne sert qu'à l'attribuer depuis l'Administration et à l'ouvrir
// depuis l'Accueil, par une vraie navigation (externe), sans route dans le Cairn.
// `depuis=cairn` lui dit de ne pas afficher l'invitation à installer l'app.
const pepettes = {
  id: 'pepettes',
  name: 'Pepettes',
  description: 'Road trip en Normandie',
  adminOnly: false,
  externe: true,
  icon: MapIcon,
  path: '/pepettes/?depuis=cairn',
  logo: '/modules/pepettes.png', // logo de la liste des modules de l'Accueil (icône de l'app, précachée)
  routes: [],
}

export default pepettes
