import { Box, ButtonBase } from '@mui/material'
import { Flocon, Plus } from '../ui/Icones'
import { focusContour } from '../ui/appui'
import { radius, space } from '../styles/tokens'
import { DURATION, EASE, avecRetour } from '../styles/motion'

export const HAUTEUR_CASE = 52

const nom = { fontSize: 13, lineHeight: '16px', fontWeight: 600, display: 'flex', gap: space[4], minWidth: 0, width: '100%' }

/**
 * Un repas de la grille. Vide : contour et « + ». Rempli : fond chip, une ligne par
 * plat (nom et parts). Dehors : fond de la page, « Dehors ».
 * - cible : le repas en cours de déplacement peut venir ici (pointillés ink).
 * - source : le repas en cours de déplacement (contour ink, atténué).
 */
const CaseRepas = ({ libelle, lignes, dehors, cible, source, onClick }) => {
  const vide = !lignes.length && !dehors
  let fond = { bgcolor: 'chip', color: 'ink' }
  if (vide) fond = { bgcolor: 'transparent', color: 'muted', boxShadow: 'inset 0 0 0 1px var(--line)' }
  if (dehors && !lignes.length) fond = { bgcolor: 'background.default', color: 'muted' }
  if (cible) fond = { ...fond, boxShadow: 'none', outline: '2px dashed var(--ink)', outlineOffset: '-2px', color: vide ? 'ink' : fond.color }
  if (source) fond = { ...fond, boxShadow: 'inset 0 0 0 2px var(--ink)', opacity: 0.6 }

  return (
    <ButtonBase
      aria-label={libelle}
      onClick={onClick}
      sx={{
        height: HAUTEUR_CASE, width: '100%', minWidth: 0, borderRadius: radius.inner, px: space[8], py: space[4],
        flexDirection: 'column', alignItems: vide ? 'center' : 'flex-start', justifyContent: 'center', gap: '1px',
        textAlign: 'left', ...fond,
        transition: avecRetour(`box-shadow ${DURATION.fade}ms ${EASE}, background-color ${DURATION.fade}ms ${EASE}, opacity ${DURATION.fade}ms ${EASE}`),
        ...focusContour,
      }}
    >
      {vide && <Plus taille={20} />}
      {dehors && !lignes.length && <Box component="span" sx={nom}>Dehors</Box>}
      {lignes.slice(0, 2).map((l) => (
        <Box component="span" key={l.id} sx={nom}>
          <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {l.nom}
          </Box>
          {l.congele && <Box component="span" sx={{ display: 'flex', alignItems: 'center', color: 'muted' }}><Flocon taille={12} /></Box>}
          <Box component="span" sx={{ color: 'muted', fontWeight: 400 }}>{`x${l.portions}`}</Box>
        </Box>
      ))}
    </ButtonBase>
  )
}

export default CaseRepas
