// Thème de la couche maison (sortie de MUI) : palette en variables CSS et mode affiché.
// Posé par chaque entrée (Cairn, Tâches, Repas, Pepettes) avec `THEMES[mode]`, lu par
// Boite et les composants qui ont besoin du mode (useThemeCairn).
import { createContext, useContext } from 'react'
import { themeDe } from './sx.js'

/** Les deux thèmes, créés une seule fois : la valeur du contexte reste stable. */
export const THEMES = { light: themeDe('light'), dark: themeDe('dark') }

export const ThemeCairn = createContext(THEMES.light)

/** Thème courant : `{ palette }`, avec `palette.mode` ('light' ou 'dark'). */
export const useThemeCairn = () => useContext(ThemeCairn)
