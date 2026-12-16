// Textes de l'état de la connexion Spotify sur l'accueil de Meloflow, sans React.
// Testé par connexion.test.js.

/** États renvoyés par spotify-oauth (action status). Tout autre état compte pour une erreur. */
export const ETATS = ['absente', 'connectee', 'expiree', 'refusee']

/** État lisible d'une réponse de status : { etat, profil } ou null si la réponse est illisible. */
export const lireStatut = (reponse) => {
  if (!reponse || !ETATS.includes(reponse.etat)) return null
  const profil = reponse.etat === 'connectee' && reponse.profil && typeof reponse.profil.nom === 'string'
    ? { nom: reponse.profil.nom, image: typeof reponse.profil.image === 'string' ? reponse.profil.image : null }
    : null
  return { etat: reponse.etat, profil }
}

/**
 * Carte affichée quand le compte Spotify n'est pas utilisable : titre, phrase et
 * bouton. null quand la connexion marche.
 */
export const carteConnexion = (etat) => {
  if (etat === 'absente') {
    return {
      titre: 'Relie ton compte Spotify',
      phrase: 'Meloflow lit tes écoutes et tes titres likés pour tes statistiques et la playlist de chaque mois. Il ne publie rien sans toi.',
      bouton: 'Connecter Spotify',
      action: 'connecter',
    }
  }
  if (etat === 'expiree') {
    return {
      titre: 'La connexion à Spotify a expiré',
      phrase: 'Spotify demande de la renouveler tous les 6 mois, ou après un retrait de l\'accès depuis ton compte.',
      bouton: 'Reconnecter Spotify',
      action: 'connecter',
    }
  }
  if (etat === 'refusee') {
    return {
      titre: 'Spotify refuse ce compte',
      phrase: 'Ajoute l\'e-mail de ce compte Spotify aux utilisateurs de l\'app, dans le dashboard Spotify for Developers, puis réessaie.',
      bouton: 'Réessayer',
      action: 'relire',
    }
  }
  return null
}

/**
 * Retour de l'autorisation Spotify dans l'adresse (?source=spotify&connexion=ok|echec,
 * posés par spotify-oauth). -> null sans retour Spotify, sinon { ok, search } où
 * `search` est la query sans ces deux paramètres.
 */
export const lireRetourSpotify = (search) => {
  const params = new URLSearchParams(search)
  if (params.get('source') !== 'spotify' || !params.get('connexion')) return null
  const ok = params.get('connexion') === 'ok'
  params.delete('source')
  params.delete('connexion')
  const reste = params.toString()
  return { ok, search: reste ? `?${reste}` : '' }
}
