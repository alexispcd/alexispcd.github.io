import { createContext, useContext } from 'react'
import { hasModule } from './access'

// Compte connecté et apparence pour les PWA séparées (Repas, Tâches) : bouton compte
// de la barre du haut et page Compte. Le Cairn passe par useAppCtx.
export const CompteCtx = createContext({ user: null, apparence: null, access: null })

export const useCompte = () => useContext(CompteCtx)

/** Initiale affichée dans le bouton compte, « ? » sans e-mail. */
export const initialeDe = (user) => user?.email?.[0]?.toUpperCase() ?? '?'

/**
 * Lignes propres au compte sur la page Compte, les mêmes partout : Sources de données
 * (compte avec Training), Administration et Atelier (admin). `ouvrir(chemin)` ouvre la
 * page du Cairn correspondante.
 */
export const lignesCompte = (access, ouvrir) => [
  access && hasModule(access, 'training') && { id: 'sources', libelle: 'Sources de données', onClick: () => ouvrir('/compte/sources') },
  access?.role === 'admin' && { id: 'admin', libelle: 'Administration', onClick: () => ouvrir('/admin') },
  // Atelier : page temporaire de la refonte, retirée avec cette ligne au lot F1.
  access?.role === 'admin' && { id: 'atelier', libelle: 'Atelier', onClick: () => ouvrir('/atelier') },
].filter(Boolean)
