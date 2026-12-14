import { createPortal } from 'react-dom'

/** Rend ses enfants à la fin de body (remplace Portal de MUI). */
const Portail = ({ children }) => createPortal(children, document.body)

export default Portail
