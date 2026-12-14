const cotes = {
  id: 'cotes',
  name: 'Côtes',
  description: 'Dénivelé pour séances running',
  adminOnly: false,
  path: '/cotes',
  routes: [
    { path: '/cotes', load: () => import('./Cotes'), handle: { title: 'Côtes', backTo: '/' } },
  ],
}

export default cotes
