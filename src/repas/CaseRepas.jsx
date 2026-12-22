import { Flocon, Plus } from '../ui/Icones'
import { focusContour } from '../ui/appui'
import { radius, space, textStyles } from '../styles/tokens'
import { DURATION, EASE, avecRetour } from '../styles/motion'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'

export const HAUTEUR_CASE = 52

const nom = { ...textStyles.secondaire, lineHeight: '16px', fontWeight: 600, display: 'flex', gap: space[4], minWidth: 0, width: '100%' }
const pointilles = { boxShadow: 'none', outline: '2px dashed var(--ink)', outlineOffset: '-2px' }

/** Lignes d'un repas : nom, flocon pour une part du congélateur, parts. */
export const LignesRepas = ({ lignes, dehors }) => (
  <>
    {dehors && !lignes.length && <Boite component="span" sx={nom}>Dehors</Boite>}
    {lignes.slice(0, 2).map((l) => (
      <Boite component="span" key={l.id} sx={nom}>
        <Boite component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {l.nom}
        </Boite>
        {l.congele && <Boite component="span" sx={{ display: 'flex', alignItems: 'center', color: 'muted' }}><Flocon taille={12} /></Boite>}
        <Boite component="span" sx={{ color: 'muted', fontWeight: 400 }}>{`x${l.portions}`}</Boite>
      </Boite>
    ))}
  </>
)

/**
 * Un repas de la grille. Vide : contour et « + ». Rempli : fond chip, une ligne par
 * plat (nom et parts). Dehors : fond de la page, « Dehors ».
 * - cible : le repas en cours de déplacement peut venir ici (pointillés ink).
 * - source : le repas en cours de déplacement (contour ink, atténué).
 * - survol : un repas glissé est au-dessus, « deplacer » (repas vide) ou « echanger ».
 * - eclair : contour ink bref après un dépôt.
 * - refCase et le reste des props vont au bouton (glisser-déposer).
 */
const CaseRepas = ({ libelle, lignes, dehors, cible, source, survol, eclair, onClick, refCase, sx, ...rest }) => {
  const vide = !lignes.length && !dehors
  let fond = { bgcolor: 'chip', color: 'ink' }
  if (vide) fond = { bgcolor: 'transparent', color: 'muted', boxShadow: 'inset 0 0 0 1px var(--line)' }
  if (dehors && !lignes.length) fond = { bgcolor: 'bg', color: 'muted' }
  if (cible) fond = { ...fond, ...pointilles, color: vide ? 'ink' : fond.color }
  if (source) fond = { ...fond, ...pointilles, outlineColor: 'var(--line)', opacity: 0.5 }
  if (survol) fond = { ...fond, bgcolor: vide ? 'surface' : fond.bgcolor, boxShadow: 'inset 0 0 0 2px var(--ink)', outline: 'none', transform: 'scale(1.03)' }
  if (eclair) fond = { ...fond, boxShadow: 'inset 0 0 0 2px var(--ink)' }

  return (
    <Appuyable
      ref={refCase}
      aria-label={libelle}
      onClick={onClick}
      {...rest}
      sx={{
        position: 'relative', height: HAUTEUR_CASE, width: '100%', minWidth: 0, borderRadius: radius.inner,
        px: space[8], py: space[4], flexDirection: 'column', alignItems: vide && !survol ? 'center' : 'flex-start',
        justifyContent: 'center', gap: '1px', textAlign: 'left',
        userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'manipulation',
        ...fond,
        transition: avecRetour(`box-shadow ${DURATION.effacement}ms ${EASE}, background-color ${DURATION.fade}ms ${EASE}, opacity ${DURATION.fade}ms ${EASE}, transform 180ms ${EASE}`),
        ...focusContour,
        ...sx,
      }}
    >
      {vide && survol !== 'deplacer' && <Plus taille={20} />}
      {survol === 'deplacer' && (
        <Boite component="span" sx={{ alignSelf: 'center', ...textStyles.legende, fontWeight: 700, color: 'ink' }}>Déplacer ici</Boite>
      )}
      <LignesRepas lignes={lignes} dehors={dehors} />
      {survol === 'echanger' && (
        <Boite component="span" aria-hidden="true" sx={{
          position: 'absolute', top: -8, right: -6, height: 22, px: '7px', borderRadius: radius.pill,
          bgcolor: 'ink', color: 'on-ink', display: 'flex', alignItems: 'center', ...textStyles.etiquette, letterSpacing: 0, fontWeight: 700,
          pointerEvents: 'none',
        }}>
          Échanger
        </Boite>
      )}
    </Appuyable>
  )
}

export default CaseRepas
