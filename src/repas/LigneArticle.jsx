import { appuiLigne, focusContourInterieur } from '../ui/appui'
import { Corbeille, Crayon } from '../ui/Icones'
import { space, textStyles } from '../styles/tokens'
import { DURATION, EASE } from '../styles/motion'
import { texteQuantite } from './courses'
import { styleSurbrillance } from './surbrillance'
import LigneBalayable from './LigneBalayable'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'

const anim = (proprietes, delai = 0) => ({
  transition: proprietes.map((p) => `${p} 220ms ${EASE} ${delai}ms`).join(', '),
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
})

/**
 * Un article de la liste. Toucher la ligne le coche ou le décoche, sur place : le
 * disque se remplit, la coche se trace, puis le nom se barre de gauche à droite.
 * Glisser vers la gauche (`LigneBalayable`) révèle deux bulles, Modifier
 * (`onModifier`) et Supprimer (`onSupprimer`), la corbeille d'abord ; le clic qui
 * termine un glissement ne coche pas. `allume` : changé par l'autre membre du foyer.
 */
const LigneArticle = ({ article, allume, ouverte, sortante, onCocher, onOuvrir, onModifier, onSupprimer }) => {
  const fait = article.checked
  const quantite = texteQuantite(article.quantity, article.unit)

  return (
    <LigneBalayable
      ouverte={ouverte}
      onOuvrir={onOuvrir}
      sortante={sortante}
      bulles={[
        { label: `Modifier ${article.name}`, icone: <Crayon taille={20} />, onClick: onModifier },
        { label: `Supprimer ${article.name}`, icone: <Corbeille taille={20} />, onClick: onSupprimer, plein: true },
      ]}
    >
      {(garde) => (
        <Appuyable
          role="checkbox"
          aria-checked={fait}
          aria-label={quantite ? `${article.name}, ${quantite}` : article.name}
          onClick={garde(onCocher)}
          sx={{
            width: '100%', minHeight: 52, px: space[14], gap: space[12], justifyContent: 'flex-start', textAlign: 'left',
            ...appuiLigne, ...focusContourInterieur, ...styleSurbrillance(allume),
          }}
        >
          <Boite component="span" aria-hidden sx={{
            position: 'relative', width: 24, height: 24, flexShrink: 0, borderRadius: '50%',
            boxShadow: 'inset 0 0 0 2px var(--ink)',
          }}>
            <Boite component="span" sx={{
              position: 'absolute', inset: 0, borderRadius: '50%', bgcolor: 'ink',
              transform: fait ? 'scale(1)' : 'scale(0)', ...anim(['transform']),
            }} />
            <Boite component="svg" viewBox="0 0 24 24" sx={{ position: 'absolute', inset: 0, width: 24, height: 24, fill: 'none', stroke: 'var(--on-ink)', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
              <Boite component="path" d="M6.5 12.5l3.5 3.5 7.5-8" sx={{
                strokeDasharray: 18, strokeDashoffset: fait ? 0 : 18, ...anim(['stroke-dashoffset'], fait ? 120 : 0),
              }} />
            </Boite>
          </Boite>
          <Boite component="span" sx={{ flex: 1, minWidth: 0, display: 'flex' }}>
            <Boite component="span" sx={{
              ...textStyles['corps-fort'], color: fait ? 'muted' : 'ink',
              backgroundImage: 'linear-gradient(currentColor, currentColor)', backgroundRepeat: 'no-repeat',
              backgroundPosition: '0 55%', backgroundSize: fait ? '100% 2px' : '0% 2px',
              transition: `background-size 220ms ${EASE} ${fait ? 80 : 0}ms, color ${DURATION.fade}ms ${EASE}`,
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
            }}>
              {article.name}
            </Boite>
          </Boite>
          {quantite && (
            <Boite component="span" sx={{ ...textStyles.secondaire, color: 'muted', flexShrink: 0, opacity: fait ? 0.5 : 1, transition: `opacity ${DURATION.fade}ms` }}>
              {quantite}
            </Boite>
          )}
        </Appuyable>
      )}
    </LigneBalayable>
  )
}

export default LigneArticle
