// Mouvement du Design System (section Mouvement du README : tokens.json n'a pas de
// famille mouvement). Une seule courbe, sans rebond.

export const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

/** Durées en millisecondes. */
export const DURATION = {
  open: 220, // ouvrir, déplier, ajouter, marquer faite
  close: 180, // fermer, replier, retirer, revenir à l'état d'avant
  fill: 400, // barre et chiffre qui se remplissent
  fade: 150, // fondu d'un texte ou d'une forme, bascule d'état
  press: 150, // appui : apparition du calque, agrandissement
  release: 200, // retour en place de la taille (réglage « Agrandit », sobre)
  effacement: 300, // disparition du calque d'appui
  page: 300, // transition de page (src/index.css)
  ressort: 390, // relâchement avec le petit ressort du réglage Animations
}

/**
 * Mouvement doux, pour ce qui se déplace sous les yeux (Tâches : lignes qui changent de
 * place, glisser-déposer, feuilles, champ qui s'agrandit) : départ progressif et arrivée
 * longue, un peu plus lent que la courbe du Design System, toujours sans rebond.
 */
export const COURBE_DOUCE = 'cubic-bezier(0.45, 0, 0.2, 1)'

/** Durées du mouvement doux, en millisecondes. */
export const DOUX = {
  deplacement: 380, // une ligne ou une carte qui change de place ou de hauteur
  ouverture: 320, // feuille qui monte, champ qui s'agrandit, élément qui apparaît
  fermeture: 260, // feuille qui descend, champ qui se replie, élément qui part
  fondu: 220, // couleur, contour, case qui se remplit
}

/** transitionDouce('min-height', DOUX.ouverture) : comme transition(), sur la courbe douce. */
export const transitionDouce = (props, duration) => []
  .concat(props)
  .map((p) => `${p} ${duration}ms ${COURBE_DOUCE}`)
  .join(', ')

/** Agrandissement à l'appui de tout objet touchable (Appuyable, sauf les lignes), 3 %. */
export const AGRANDISSEMENT = 1.03

/**
 * Courbe du petit ressort du retour en place après l'agrandissement : raideur 400, amortissement
 * 30, masse 1, dépassement d'environ 3 %, 390 ms. Échantillonnage testé sur l'iPhone
 * pendant la refonte. Sans prise en charge de linear() : la courbe sobre.
 */
export const RESSORT = 'linear(0, 0.039, 0.132, 0.255, 0.386, 0.514, 0.631, 0.732, 0.815, 0.882, '
  + '0.933, 0.97, 0.996, 1.013, 1.023, 1.027, 1.028, 1.027, 1.024, 1.021, 1.017, 1.013, 1.01, '
  + '1.007, 1.005, 1.003, 1)'

/** transition('opacity', DURATION.fade) -> 'opacity 150ms cubic-bezier(...)'. */
export const transition = (props, duration) => []
  .concat(props)
  .map((p) => `${p} ${duration}ms ${EASE}`)
  .join(', ')

/**
 * Ajoute le retour en place de l'agrandissement (variable --retour-transition posée
 * sur :root par StylesGlobaux) à la transition d'un objet touchable en entier. À utiliser
 * pour toute transition posée sur un Appuyable : elle écrase celle d'Appuyable.
 */
export const avecRetour = (transitions) => `${transitions}, var(--retour-transition)`
