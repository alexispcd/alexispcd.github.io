import { border, size, space } from '../../../styles/tokens'
import { DURATION, transition } from '../../../styles/motion'
import { sansMouvement } from '../../../ui/appui'
import { ChevronBas } from '../../../ui/Icones'
import Depli from './Depli'
import { ligneBouton } from './ligne'
import Boite from '../../../ui/Boite'
import Appuyable from '../../../ui/Appuyable'
import Texte from '../../../ui/Texte'

const numeroSx = { width: '14px', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }

/**
 * Un bloc de la carte « Ta séance », en accordéon (superset, échauffement, retour au
 * calme). Replié : numéro, titre, sous-ligne et chevron vers le bas. Déplié : la
 * sous-ligne se referme, le chevron fait un demi-tour, puis le contenu (children).
 * - numero : chaîne vide pour un bloc sans numéro (la colonne reste, pour l'alignement).
 * - present : faux, la ligne se referme puis onExited la retire de la liste ;
 *   apparait : ligne ajoutée, ouverte en fondu.
 * - refBouton, decritPar : le bouton de l'en-tête (focus) et l'id de ce qui le décrit.
 */
const LigneBloc = ({
  numero = '', titre, sousLigne, ouvert, present = true, apparait = false,
  onBasculer, onExited, refBouton, decritPar, children,
}) => {
  const duree = ouvert ? DURATION.open : DURATION.close
  return (
    <Depli ouvert={present} appear={apparait} onExited={onExited}>
      <Boite sx={{ borderTop: `${border.filet} solid`, borderColor: 'line' }}>
        <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[12] }}>
          <Texte variant="corps-fort" component="span" sx={{ ...numeroSx, color: 'muted' }}>{numero}</Texte>
          <Appuyable
            ref={refBouton}
            aria-expanded={ouvert}
            aria-describedby={decritPar}
            onClick={onBasculer}
            sx={{ ...ligneBouton, gap: space[8], flex: '1 1 0', minWidth: 0, minHeight: size.cible, py: space[12] }}
          >
            <Boite sx={{ display: 'flex', flexDirection: 'column', flex: '1 1 0', minWidth: 0 }}>
              <Texte variant="corps-fort" component="span">{titre}</Texte>
              <Depli ouvert={!ouvert}>
                <Texte
                  variant="secondaire"
                  component="span"
                  sx={{
                    display: 'block', color: 'muted', fontVariantNumeric: 'tabular-nums',
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  }}
                >
                  {sousLigne}
                </Texte>
              </Depli>
            </Boite>
            <Boite
              component="span"
              sx={{
                display: 'flex',
                flexShrink: 0,
                color: 'muted',
                transform: ouvert ? 'rotate(180deg)' : 'none',
                transition: transition('transform', duree),
                ...sansMouvement(),
              }}
            >
              <ChevronBas taille={16} />
            </Boite>
          </Appuyable>
        </Boite>

        <Depli ouvert={ouvert}>
          <Boite sx={{ display: 'flex', flexDirection: 'column', pb: space[12] }}>{children}</Boite>
        </Depli>
      </Boite>
    </Depli>
  )
}

export default LigneBloc
