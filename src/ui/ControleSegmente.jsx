import { radius, size, space, textStyles } from '../styles/tokens'
import { DURATION, avecRetour, transition } from '../styles/motion'
import { focusContour, sansMouvement } from './appui'
import Boite from './Boite'
import Appuyable from './Appuyable'

const ETROIT = '@media (max-width: 359.98px)'

/**
 * Choix exclusif entre 2 à 4 options courtes. Conteneur chip, marge 4 px,
 * radius-controle (4 + radius-inner) ; segments de même largeur, 44 px, radius-inner.
 * Le fond ink de l'option choisie glisse d'un segment à l'autre (220 ms, courbe du
 * Design System), le texte bascule en fondu de 150 ms ; rien ne bouge quand l'iPhone
 * réduit les animations. Sans option choisie, pas de fond : il apparaît d'un coup sur
 * la première choisie. L'option choisie est marquée par `aria-pressed`.
 * - options : [{ valeur, libelle, libelleCourt }] ou chaînes ; `libelleCourt`, facultatif,
 *   remplace le libellé sous 360 px de large.
 * - label : nom du groupe pour le lecteur d'écran.
 */
const ControleSegmente = ({ options, valeur, onChange, label, sx }) => {
  const opts = options.map((o) => (typeof o === 'object' ? o : { valeur: o, libelle: o }))
  const index = opts.findIndex((o) => o.valeur === valeur)
  return (
    <Boite
      role="group"
      aria-label={label}
      sx={{
        position: 'relative',
        display: 'flex',
        gap: space[4],
        p: space[4],
        borderRadius: radius.controle,
        bgcolor: 'chip',
        ...sx,
      }}
    >
      {index >= 0 && (
        <Boite
          aria-hidden="true"
          sx={{
            position: 'absolute',
            top: space[4],
            bottom: space[4],
            left: space[4],
            // Largeur d'un segment : la place moins la marge et les écarts, partagée.
            width: `calc((100% - ${space[4]} * ${opts.length + 1}) / ${opts.length})`,
            // Décalage d'un segment : sa largeur (100 % de la sienne) plus un écart.
            transform: `translateX(calc(${index} * (100% + ${space[4]})))`,
            borderRadius: radius.inner,
            bgcolor: 'ink',
            transition: transition('transform', DURATION.open),
            ...sansMouvement(),
          }}
        />
      )}
      {opts.map((opt) => {
        const choisie = opt.valeur === valeur
        return (
          <Appuyable
            key={opt.valeur}
            aria-pressed={choisie}
            onClick={() => onChange?.(opt.valeur)}
            sx={{
              ...textStyles.corps,
              fontWeight: 600,
              position: 'relative',
              flex: '1 1 0',
              minWidth: 0,
              height: size.cible,
              borderRadius: radius.inner,
              bgcolor: 'transparent',
              color: choisie ? 'on-ink' : 'ink',
              transition: avecRetour(transition('color', DURATION.fade)),
              ...sansMouvement(),
              ...focusContour,
            }}
          >
            {opt.libelleCourt ? (
              <>
                <Boite component="span" sx={{ [ETROIT]: { display: 'none' } }}>{opt.libelle}</Boite>
                <Boite component="span" sx={{ display: 'none', [ETROIT]: { display: 'inline' } }}>{opt.libelleCourt}</Boite>
              </>
            ) : opt.libelle}
          </Appuyable>
        )
      })}
    </Boite>
  )
}

export default ControleSegmente
