import { createContext, useContext } from 'react'

// Compte connecté et apparence pour les PWA séparées (Repas, Tâches) : bouton compte
// de la barre du haut et page Compte. Le Cairn passe par useAppCtx.
export const CompteCtx = createContext({ user: null, apparence: null })

export const useCompte = () => useContext(CompteCtx)

/** Initiale affichée dans le bouton compte, « ? » sans e-mail. */
export const initialeDe = (user) => user?.email?.[0]?.toUpperCase() ?? '?'
