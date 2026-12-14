import { DOUX, transitionDouce } from '../styles/motion'
import { focusContourInterieur, sansMouvement } from '../ui/appui'
import { Epingle } from '../ui/Icones'
import CaseTache from './CaseTache'
import Points from './Points'
import { pointsDe, sousLigne } from './jours'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'
import Texte from '../ui/Texte'

// Trait du titre barré : tiré de gauche à droite, ligne par ligne.
const DUREE_TRAIT = 420

/**
 * Ligne d'une tâche : case à gauche, puis titre, sous-ligne et effort. Toucher ouvre
 * sa feuille d'actions ; un appui long la soulève pour la glisser (LigneTriable).
 * - faite : état affiché, qui peut devancer la tâche (cochée, pas encore descendue).
 * - fantome : la place de la tâche soulevée, en pointillés, contenu atténué.
 * - refLigne, style : branchement du tri (dnd-kit) ; poignees : écouteurs de l'appui long.
 */
const LigneTache = ({ tache, faite, premiere, fantome, refLigne, style, poignees, onCocher, onOuvrir }) => {
  // Sous-ligne de l'état réel : rien ne change de hauteur pendant que la ligne se barre
  // ou se débarre.
  const sous = sousLigne(tache)
  return (
    <Boite ref={refLigne} style={style} data-flip={tache.id} sx={{
      position: 'relative', display: 'flex', alignItems: 'center', minHeight: '60px',
      borderTop: premiere || fantome ? 'none' : '1px solid', borderColor: 'line',
      // Place de la tâche soulevée : pointillés, comme le repas d'origine dans Repas.
      ...(fantome && {
        borderRadius: '14px', outline: '2px dashed', outlineColor: 'line', outlineOffset: '-2px',
        '& > *': { opacity: 0.3 },
      }),
    }}>
      <CaseTache faite={faite} onClick={onCocher} sx={{ ml: '2px' }} />
      <Appuyable
        {...poignees}
        onClick={onOuvrir}
        sx={{
          flex: 1, minWidth: 0, alignSelf: 'stretch',
          display: 'flex', alignItems: 'center', gap: '12px', justifyContent: 'flex-start',
          pl: '4px', pr: '16px', textAlign: 'left', borderRadius: '14px',
          userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none',
          '&::after': { display: 'none' },
          ...focusContourInterieur,
        }}
      >
        <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px', py: '8px' }}>
          <Texte variant="corps-fort" sx={{ color: faite ? 'muted' : 'ink', transition: transitionDouce('color', DOUX.fondu), ...sansMouvement() }}>
            {/* Trait dessiné par un fond d'une ligne de haut, qui s'allonge sur chaque ligne du titre. */}
            <Boite component="span" sx={{
              backgroundImage: 'linear-gradient(currentColor, currentColor)',
              backgroundRepeat: 'no-repeat',
              backgroundPosition: '0 56%',
              backgroundSize: faite ? '100% 1.5px' : '0% 1.5px',
              boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone',
              transition: transitionDouce('background-size', faite ? DUREE_TRAIT : DOUX.fermeture),
              ...sansMouvement(),
            }}>
              {tache.title}
            </Boite>
          </Texte>
          {sous && <Texte variant="secondaire" sx={{ color: 'muted' }}>{sous}</Texte>}
        </Boite>
        {tache.fixed && !faite && (
          <Boite component="span" sx={{ color: 'muted', display: 'flex' }}>
            <Epingle taille={16} titre="Jour fixe" />
          </Boite>
        )}
        <Points points={pointsDe(tache)} attenue={faite} />
      </Appuyable>
    </Boite>
  )
}

export default LigneTache
