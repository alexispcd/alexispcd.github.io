import { jsx } from '@emotion/react'
import { traduireSx } from './sx'
import { useThemeCairn } from './themeCairn'

/**
 * Boîte de base de la couche maison (remplace Box de MUI) : un élément (div par défaut,
 * ou `component`) stylé par `sx`, écrit comme pour MUI (raccourcis, jetons, espacements en
 * multiples de 8, voir sx.js). Toutes les autres props passent à l'élément.
 */
const Boite = ({ component = 'div', sx, ...props }) => {
  const theme = useThemeCairn()
  return jsx(component, { ...props, css: traduireSx(sx, theme) })
}

export default Boite
