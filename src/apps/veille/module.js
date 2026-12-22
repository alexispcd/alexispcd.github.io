const veille = {
  id: 'veille',
  name: 'Veille',
  description: 'Ressources tech à suivre',
  adminOnly: false,
  path: '/veille',
  routes: [
    { path: '/veille', load: () => import('./VeillePage'), handle: { title: 'Veille', backTo: '/' } },
    { path: '/veille/article/:articleId', load: () => import('./ArticleDetail'), handle: { title: 'Article', backTo: '/veille' } },
  ],
}

export default veille
