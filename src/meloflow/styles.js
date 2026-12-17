import { space } from '../styles/tokens'

// La carte d'attente annule l'écart de la colonne : son propre écart s'ouvre et se
// replie avec elle (comme Sources de données).
export const ATTENTE_SX = { mb: `-${space[12]}`, '& .repli-interieur': { pb: space[12] } }
