import { border, radius, size, space } from '../../../styles/tokens'
import { ChevronDroit } from '../../../ui/Icones'
import { ligneBouton } from '../compose/ligne'
import Boite from '../../../ui/Boite'
import Appuyable from '../../../ui/Appuyable'
import Texte from '../../../ui/Texte'

/**
 * Exercice d'un bloc de Modifier : ligne de 64 px sous un filet, nom en corps-fort, dose
 * en secondaire, chevron vers la fiche. Toute la ligne ouvre la fiche.
 * - refLigne, style : branchement du tri (dnd-kit) ; poignees : écouteurs de l'appui long.
 * - fantome : place de l'exercice soulevé, en pointillés, contenu atténué.
 */
const LigneExercice = ({ nom, dose, onClick, refLigne, style, poignees, fantome = false }) => (
  <Boite ref={refLigne} style={style} sx={{ borderTop: `${border.filet} solid`, borderColor: fantome ? 'transparent' : 'line' }}>
    <Appuyable
      aria-label={`Ouvrir la fiche : ${nom}`}
      {...poignees}
      onClick={onClick}
      sx={{
        ...ligneBouton,
        minHeight: size.ligneDouble,
        py: space[8],
        ...(fantome && {
          borderRadius: radius.inner, outline: '2px dashed', outlineColor: 'line', outlineOffset: '-2px',
          '& > *': { opacity: 0.3 },
        }),
      }}
    >
      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[2], flex: '1 1 0', minWidth: 0 }}>
        <Texte variant="corps-fort" component="span">{nom}</Texte>
        <Texte variant="secondaire" component="span" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{dose}</Texte>
      </Boite>
      <Boite component="span" sx={{ display: 'flex', flexShrink: 0, color: 'muted' }}><ChevronDroit taille={16} /></Boite>
    </Appuyable>
  </Boite>
)

export default LigneExercice
