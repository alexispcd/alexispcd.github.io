import { useState } from 'react'
import { keyframes } from '@emotion/react'
import { radius, size, space, textStyles } from '../styles/tokens'
import { DURATION, EASE } from '../styles/motion'
import { focusContour, sansMouvement } from './appui'
import { Moins, Plus } from './Icones'
import Boite from './Boite'
import Appuyable from './Appuyable'
import Texte from './Texte'

// La nouvelle valeur arrive du bas quand elle monte, du haut quand elle descend.
const monte = keyframes`from { transform: translateY(45%); opacity: 0; } to { transform: none; opacity: 1; }`
const descend = keyframes`from { transform: translateY(-45%); opacity: 0; } to { transform: none; opacity: 1; }`

const bouton = {
  width: size.cible,
  height: size.cible,
  flexShrink: 0,
  borderRadius: radius.pill,
  bgcolor: 'chip',
  color: 'ink',
  // À une borne : icône muted et vrai `disabled` (hors du seuil de contraste, assumé).
  '&.est-desactive': { color: 'muted' },
  ...focusContour,
}

/**
 * Règle une petite valeur entière sur une ligne : libellé, moins, valeur en 17 px
 * gras tabulaire, plus. La nouvelle valeur glisse dans le sens du changement (150 ms).
 * - labelMoins, labelPlus : l'action de chaque bouton (« Un tour de moins »).
 * - pas : écart d'un appui (1 par défaut, 5 pour une durée en secondes).
 * - formater : texte affiché pour la valeur (« 30 s »), la valeur brute sinon.
 */
const Compteur = ({
  libelle, valeur, min = 0, max = Infinity, pas = 1, formater, onChange, labelMoins, labelPlus, sx,
}) => {
  // Sens du dernier changement, ajusté au rendu : rien au premier affichage.
  const [precedente, setPrecedente] = useState(valeur)
  const [sens, setSens] = useState(0)
  if (valeur !== precedente) {
    setSens(valeur > precedente ? 1 : -1)
    setPrecedente(valeur)
  }
  return (
    <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[12], minHeight: size.ligne, ...sx }}>
      <Texte variant="corps" sx={{ flex: '1 1 0', minWidth: 0 }}>{libelle}</Texte>
      <Appuyable
        aria-label={labelMoins}
        disabled={valeur - pas < min}
        onClick={() => onChange?.(valeur - pas)}
        sx={bouton}
      >
        <Moins taille={18} />
      </Appuyable>
      <Texte
        component="span"
        aria-live="polite"
        sx={{
          ...textStyles['titre-barre'],
          fontWeight: 700,
          minWidth: '14px',
          textAlign: 'center',
          fontVariantNumeric: 'tabular-nums',
          overflow: 'hidden',
        }}
      >
        <Boite
          key={valeur}
          component="span"
          sx={{
            display: 'inline-block',
            animation: sens ? `${sens > 0 ? monte : descend} ${DURATION.fade}ms ${EASE}` : undefined,
            ...sansMouvement(),
          }}
        >
          {formater ? formater(valeur) : valeur}
        </Boite>
      </Texte>
      <Appuyable
        aria-label={labelPlus}
        disabled={valeur + pas > max}
        onClick={() => onChange?.(valeur + pas)}
        sx={bouton}
      >
        <Plus taille={18} />
      </Appuyable>
    </Boite>
  )
}

export default Compteur
