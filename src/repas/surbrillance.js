import { keyframes } from '@emotion/react'

// Surbrillance brève d'un élément changé par l'autre membre du foyer : fond chip qui
// tient un instant puis s'efface (1,2 s), rien avec « Réduire les animations ».
const eclat = keyframes`
  0% { background-color: var(--chip); }
  40% { background-color: var(--chip); }
  100% { background-color: transparent; }
`

export const styleSurbrillance = (allume) => (allume
  ? { animation: `${eclat} 1200ms cubic-bezier(0.32, 0.72, 0, 1)`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }
  : {})
