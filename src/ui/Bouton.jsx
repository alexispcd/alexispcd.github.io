import { useId } from 'react'
import { radius, size, space, textStyles } from '../styles/tokens'
import { DURATION, avecRetour, transition } from '../styles/motion'
import Apparition from './Apparition'
import { focusContour, sansMouvement } from './appui'
import Boite from './Boite'
import Appuyable from './Appuyable'
import Texte from './Texte'

const COULEURS = {
  ink: { bgcolor: 'ink', color: 'on-ink' },
  chip: { bgcolor: 'chip', color: 'ink' },
  texte: { bgcolor: 'transparent', color: 'muted' },
}

/**
 * Bouton plein du Design System.
 * - variante : 'ink' (action principale), 'chip' (secondaire), 'texte' (muted, sans fond).
 * - niveau : 'dedans' (posé dans une carte ou une barre, radius-inner) ou 'page'
 *   (au niveau des cartes, directement sur bg, radius-card).
 * - petit : 44 px au lieu de 52.
 * - disabled exige `raison`, affichée en `secondaire` juste au-dessus (centrée si
 *   le bouton est pleine largeur) : jamais de bouton désactivé sans explication.
 * - raisonDansBarre : la raison est portée par la BarreBas (sa prop `phrase`), le
 *   bouton ne l'affiche pas ; un aria-describedby passé en prop est transmis.
 */
const Bouton = ({
  variante = 'ink',
  niveau = 'dedans',
  petit = false,
  pleineLargeur = false,
  disabled = false,
  raison,
  raisonDansBarre = false,
  children,
  sx,
  ...rest
}) => {
  const raisonId = useId()
  if (disabled && !raison && !raisonDansBarre && import.meta.env.DEV) {
    console.error('[Bouton] bouton désactivé sans `raison`')
  }
  const raisonAffichee = disabled && Boolean(raison) && !raisonDansBarre

  const couleurs = disabled
    ? { bgcolor: variante === 'texte' ? 'transparent' : 'track', color: 'muted' }
    : COULEURS[variante] ?? COULEURS.ink

  const bouton = (
    <Appuyable
      disabled={disabled}
      aria-describedby={raisonAffichee ? raisonId : undefined}
      sx={{
        ...textStyles.bouton,
        height: petit ? size.cible : size.ligne,
        px: space[16],
        width: pleineLargeur ? '100%' : 'auto',
        borderRadius: niveau === 'page' ? radius.card : radius.inner,
        ...couleurs,
        transition: avecRetour(transition(['background-color', 'color'], DURATION.fade)),
        ...sansMouvement(),
        ...focusContour,
        ...sx,
      }}
      {...rest}
    >
      {children}
    </Appuyable>
  )

  // Sans raison possible, le bouton seul. Avec une raison, le même arbre que le bouton
  // soit actif ou non (il garde son focus), et la raison s'ouvre en hauteur au-dessus.
  if (!raison || raisonDansBarre) return bouton
  return (
    <Boite sx={{ display: 'flex', flexDirection: 'column', alignItems: pleineLargeur ? 'stretch' : 'flex-start', width: pleineLargeur ? '100%' : 'auto' }}>
      <Apparition ouvert={raisonAffichee} sx={{ pb: space[8] }}>
        <Texte id={raisonId} variant="secondaire" sx={{ color: 'muted', textAlign: pleineLargeur ? 'center' : undefined }}>{raison}</Texte>
      </Apparition>
      {bouton}
    </Boite>
  )
}

export default Bouton
