// Repas et Tâches ouverts depuis le Cairn : l'Accueil ajoute `?depuis=cairn` à leur
// adresse, et seulement dans ce cas leur barre du haut montre le chevron de retour
// vers le Cairn (rien quand l'app est ouverte depuis son icône).

/**
 * Vrai quand l'app a été ouverte depuis le Cairn (`?depuis=cairn`), gardé pour la
 * session sous `cle` (le paramètre disparaît au premier changement de page).
 */
export const ouvertDepuisCairn = (search, stockage, cle) => {
  const depuis = new URLSearchParams(search).get('depuis') === 'cairn'
  try {
    if (depuis) stockage.setItem(cle, '1')
    return depuis || stockage.getItem(cle) === '1'
  } catch {
    return depuis
  }
}

const sessionSure = () => {
  try {
    return window.sessionStorage
  } catch {
    return { getItem: () => null, setItem: () => {} }
  }
}

/** Retour vers le Cairn si l'app en vient, sinon undefined. Lu une fois au chargement. */
export const retourVersCairn = (cle) => (
  ouvertDepuisCairn(window.location.search, sessionSure(), cle)
    ? () => window.location.assign('/')
    : undefined
)
