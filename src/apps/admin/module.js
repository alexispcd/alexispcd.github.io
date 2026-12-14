const admin = {
  id: 'admin',
  name: 'Administration',
  description: 'Comptes et droits',
  adminOnly: true,
  path: '/admin',
  routes: [
    { path: '/admin', load: () => import('./AdminPage'), handle: { title: 'Administration', backTo: '/compte' } },
  ],
}

export default admin
