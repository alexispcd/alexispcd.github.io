import Checklist from '@mui/icons-material/Checklist'

// Tâches est une PWA séparée (/taches/, son propre manifeste et service worker) :
// ce descripteur ne sert qu'à l'attribuer depuis l'Administration et à l'ouvrir
// depuis l'Accueil, par une vraie navigation (externe), sans route dans le Cairn.
const taches = {
  id: 'taches',
  name: 'Tâches',
  description: 'Tâches perso réparties sur les jours',
  adminOnly: false,
  externe: true,
  icon: Checklist,
  path: '/taches/',
  routes: [],
}

export default taches
