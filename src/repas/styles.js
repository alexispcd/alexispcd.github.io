import { radius, space, textStyles } from '../styles/tokens'

// Styles partagés des feuilles et champs de Repas.

/** Champ de saisie sur fond chip, 16 px (pas de zoom d'iOS). */
export const champ = {
  ...textStyles.corps, fontSize: '16px', bgcolor: 'chip', borderRadius: radius.inner,
  px: space[12], minHeight: '44px', width: '100%',
}

/** Titre d'une feuille de saisie, centré dans le premier bloc. */
export const titreFeuille = { textAlign: 'center', py: space[14], px: space[16] }

/** Bloc d'une feuille : marges de 16 px, filet au-dessus. */
export const blocFeuille = {
  display: 'flex', flexDirection: 'column', gap: space[8], px: space[16], py: space[12],
  borderTop: '1px solid', borderColor: 'line',
}
