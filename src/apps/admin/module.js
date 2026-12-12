import AdminPanelSettings from '@mui/icons-material/AdminPanelSettings'

const admin = {
  id: 'admin',
  name: 'Administration',
  description: 'Comptes et droits',
  adminOnly: true,
  icon: AdminPanelSettings,
  path: '/admin',
  routes: [
    { path: '/admin', load: () => import('./AdminPage'), handle: { title: 'Administration', backTo: '/compte' } },
    { path: '/admin/comptes', load: () => import('./TousComptesPage'), handle: { title: 'Tous les comptes', backTo: '/admin' } },
  ],
}

export default admin
