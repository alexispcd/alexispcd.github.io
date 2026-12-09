import { Box, ButtonBase, Typography } from '@mui/material'
import { Moins, Plus } from '../ui/Icones'
import { focusContour } from '../ui/appui'
import { radius, space } from '../styles/tokens'
import { HAUTEUR_CASE, LignesRepas } from './CaseRepas'

const petitRond = {
  width: 32, height: 32, flexShrink: 0, borderRadius: radius.pill, color: 'on-ink',
  bgcolor: 'color-mix(in srgb, var(--on-ink) 18%, transparent)', ...focusContour,
  '&.Mui-disabled': { opacity: 0.35, color: 'on-ink' },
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
      <Box sx={{
        ...caseSx, bgcolor: 'ink', color: 'on-ink', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', px: '6px',
      }}>
        <ButtonBase aria-label={`Une part de moins, ${libelle}`} onClick={onMoins} sx={petitRond}><Moins taille={16} /></ButtonBase>
        <Typography variant="corps-fort" aria-live="polite" sx={{ color: 'on-ink', fontWeight: 700 }}>{`x${parts}`}</Typography>
        <ButtonBase aria-label={`Une part de plus, ${libelle}`} disabled={!plusPossible} onClick={onPlus} sx={petitRond}><Plus taille={16} /></ButtonBase>
      </Box>
    )
  }
  if (ouvert) {
    return (
      <ButtonBase
        aria-label={`Placer une part, ${libelle}`}
        disabled={!plusPossible}
        onClick={onPlus}
        sx={{
          ...caseSx, px: space[8], py: space[4], flexDirection: 'column', alignItems: lignes.length ? 'flex-start' : 'center',
          justifyContent: 'center', gap: '1px', textAlign: 'left', color: 'ink',
          boxShadow: 'inset 0 0 0 1px var(--line)', ...focusContour,
          '&.Mui-disabled': { opacity: 0.45, boxShadow: 'inset 0 0 0 1px var(--line)' },
          '& > span': { color: 'muted' },
        }}
      >
        {lignes.length ? <LignesRepas lignes={lignes} dehors={false} /> : <Plus taille={20} />}
      </ButtonBase>
    )
  }
  return (
    <Box aria-label={`${libelle}, indisponible`} role="img" sx={{
      ...caseSx, px: space[8], py: space[4], display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '1px',
      opacity: 0.45, color: 'muted',
      ...(lignes.length ? { bgcolor: 'chip' } : dehors ? { bgcolor: 'background.default' } : { boxShadow: 'inset 0 0 0 1px var(--line)' }),
    }}>
      <LignesRepas lignes={lignes} dehors={dehors} />
    </Box>
  )
}

export default CasePlacement
