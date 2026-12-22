import { useId } from 'react'
import { radius, size, space, textStyles } from '../styles/tokens'
import { DURATION, avecRetour, transition } from '../styles/motion'
import Apparition from './Apparition'
import { focusContour, sansMouvement } from './appui'
import Boite from './Boite'
import Appuyable from './Appuyable'
import Texte from './Texte'
import { useManque } from './useManque'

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
 * - raison : ce qui manque pour envoyer, ou null. Le bouton garde son aspect et reste
 *   actif (règle 52) : le toucher montre la raison juste au-dessus (centrée si le bouton
 *   est pleine largeur), sans appeler onClick. Dans une
 *   barre du bas, prendre BarreEnvoi ; dans une feuille, `raison` sur la ligne.
 * - disabled : seulement pendant une autre action en cours, jamais pour une saisie incomplète.
 */
const Bouton = ({
  variante = 'ink',
  niveau = 'dedans',
  petit = false,
  pleineLargeur = false,
  disabled = false,
  raison,
  onClick,
  children,
  sx,
  ...rest
}) => {
  const raisonId = useId()
  const { phrase, tenter } = useManque(raison)

  const couleurs = disabled
    ? { bgcolor: variante === 'texte' ? 'transparent' : 'track', color: 'muted' }
    : COULEURS[variante] ?? COULEURS.ink

  const bouton = (
    <Appuyable
      disabled={disabled}
      aria-describedby={phrase ? raisonId : undefined}
      onClick={(e) => tenter(() => onClick?.(e))}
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

  // Sans la prop `raison`, le bouton seul. Avec elle, même null, toujours le même arbre
  // (le bouton garde son focus), et la raison s'ouvre en hauteur au-dessus.
  if (raison === undefined) return bouton
  return (
    <Boite sx={{ display: 'flex', flexDirection: 'column', alignItems: pleineLargeur ? 'stretch' : 'flex-start', width: pleineLargeur ? '100%' : 'auto' }}>
      <Boite aria-live="polite">
        <Apparition ouvert={Boolean(phrase)} sx={{ pb: space[8] }}>
          <Texte id={raisonId} variant="secondaire" sx={{ color: 'muted', textAlign: pleineLargeur ? 'center' : undefined }}>{phrase}</Texte>
        </Apparition>
      </Boite>
      {bouton}
    </Boite>
  )
}

export default Bouton
