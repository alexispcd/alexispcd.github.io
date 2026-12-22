import { Moins, Plus } from '../ui/Icones'
import { focusContour, zoneElargie } from '../ui/appui'
import { radius, space } from '../styles/tokens'
import { HAUTEUR_CASE, LignesRepas } from './CaseRepas'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'
import Texte from '../ui/Texte'

const petitRond = {
  width: 32, height: 32, flexShrink: 0, borderRadius: radius.pill, color: 'on-ink',
  bgcolor: 'color-mix(in srgb, var(--on-ink) 18%, transparent)', ...focusContour, ...zoneElargie('6px'),
  '&.est-desactive': { opacity: 0.35, color: 'on-ink' },
}

const caseSx = {
  height: HAUTEUR_CASE, width: '100%', minWidth: 0, borderRadius: radius.inner,
}

/**
 * Un repas de la grille en mode placement.
 * - parts > 0 : fond ink, − et + autour du nombre de parts du plat placé ici.
 * - ouvert : place libre, toucher y pose une part (contour, plats déjà là en muted, +).
 * - sinon (complet, passé ou dehors) : le repas tel quel, atténué, sans action.
 */
const CasePlacement = ({ libelle, parts, ouvert, plusPossible, lignes, dehors, onPlus, onMoins }) => {
  if (parts > 0) {
    return (
      <Boite sx={{
        ...caseSx, bgcolor: 'ink', color: 'on-ink', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', px: '6px',
      }}>
        <Appuyable aria-label={`Une part de moins, ${libelle}`} onClick={onMoins} sx={petitRond}><Moins taille={16} /></Appuyable>
        <Texte variant="corps-fort" aria-live="polite" sx={{ color: 'on-ink', fontWeight: 700 }}>{`x${parts}`}</Texte>
        <Appuyable aria-label={`Une part de plus, ${libelle}`} disabled={!plusPossible} onClick={onPlus} sx={petitRond}><Plus taille={16} /></Appuyable>
      </Boite>
    )
  }
  if (ouvert) {
    return (
      <Appuyable
        aria-label={`Placer une part, ${libelle}`}
        disabled={!plusPossible}
        onClick={onPlus}
        sx={{
          ...caseSx, px: space[8], py: space[4], flexDirection: 'column', alignItems: lignes.length ? 'flex-start' : 'center',
          justifyContent: 'center', gap: '1px', textAlign: 'left', color: 'ink',
          boxShadow: 'inset 0 0 0 1px var(--line)', ...focusContour,
          '&.est-desactive': { opacity: 0.45, boxShadow: 'inset 0 0 0 1px var(--line)' },
          '& > span': { color: 'muted' },
        }}
      >
        {lignes.length ? <LignesRepas lignes={lignes} dehors={false} /> : <Plus taille={20} />}
      </Appuyable>
    )
  }
  return (
    <Boite aria-label={`${libelle}, indisponible`} role="img" sx={{
      ...caseSx, px: space[8], py: space[4], display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '1px',
      opacity: 0.45, color: 'muted',
      ...(lignes.length ? { bgcolor: 'chip' } : dehors ? { bgcolor: 'bg' } : { boxShadow: 'inset 0 0 0 1px var(--line)' }),
    }}>
      <LignesRepas lignes={lignes} dehors={dehors} />
    </Boite>
  )
}

export default CasePlacement
