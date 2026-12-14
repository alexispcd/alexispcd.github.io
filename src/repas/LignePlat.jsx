import { Corbeille, Flocon, LienExterne } from '../ui/Icones'
import { appuiLigne, focusContourInterieur } from '../ui/appui'
import { space, textStyles } from '../styles/tokens'
import { styleSurbrillance } from './surbrillance'
import LigneBalayable from './LigneBalayable'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'
import Texte from '../ui/Texte'

/**
 * Un plat dans la liste : nom et dernière fois, parts au congélateur à droite (flocon
 * et nombre). Toucher ouvre la fiche (`onFiche`). Glisser vers la gauche
 * (`LigneBalayable`) révèle Jow (s'il a un lien) et, au bord, Supprimer,
 * comme la corbeille d'un article de Courses.
 * `allume` : changé par l'autre membre du foyer, le fond s'allume un instant.
 */
const LignePlat = ({ plat, sousLigne, stock, allume, ouverte, onOuvrir, onFiche, onSupprimer }) => (
  <LigneBalayable
    ouverte={ouverte}
    onOuvrir={onOuvrir}
    bulles={[
      ...(plat.jow_url
        ? [{ label: `Ouvrir ${plat.name} dans Jow`, icone: <LienExterne taille={20} />, href: plat.jow_url, onClick: () => onOuvrir(false) }]
        : []),
      { label: `Supprimer ${plat.name}`, icone: <Corbeille taille={20} />, onClick: onSupprimer, plein: true },
    ]}
  >
    {(garde) => (
      <Appuyable
        aria-label={`${plat.name}, ${sousLigne}${stock > 0 ? `, ${stock} au congélateur` : ''}`}
        onClick={garde(onFiche)}
        sx={{
          width: '100%', minHeight: 64, px: space[16], py: '10px', gap: space[12],
          justifyContent: 'flex-start', textAlign: 'left',
          ...appuiLigne, ...focusContourInterieur, ...styleSurbrillance(allume),
        }}
      >
        <Boite component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <Texte component="span" variant="corps-fort" noWrap>{plat.name}</Texte>
          <Texte component="span" variant="secondaire" sx={{ color: 'muted' }}>{sousLigne}</Texte>
        </Boite>
        {stock > 0 && (
          <Boite
            component="span"
            aria-hidden
            sx={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, color: 'muted', ...textStyles.secondaire }}
          >
            <Flocon taille={16} />
            {stock}
          </Boite>
        )}
      </Appuyable>
    )}
  </LigneBalayable>
)

export default LignePlat
