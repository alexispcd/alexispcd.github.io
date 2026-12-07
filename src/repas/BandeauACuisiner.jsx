import { Box, ButtonBase, Typography } from '@mui/material'
import Carte from '../ui/Carte'
import { focusContour } from '../ui/appui'
import { radius, size, space, textStyles } from '../styles/tokens'
import { DURATION, EASE, avecRetour } from '../styles/motion'

/**
 * Bandeau « À cuisiner » au-dessus de la grille : une pastille par plat prévu (nom et
 * parts pas encore placées), qui défile de côté. Toucher une pastille ouvre la mini-grille.
 * Une pastille changée par l'autre membre du foyer s'entoure un instant.
 */
const BandeauACuisiner = ({ lignes, surbrillance = {}, onChoisir }) => (
  <Carte sx={{ gap: space[8], px: 0, py: space[12], flexShrink: 0 }}>
    <Typography variant="etiquette" sx={{ color: 'muted', px: space[14] }}>À cuisiner</Typography>
    <Box sx={{
      display: 'flex', gap: space[8], overflowX: 'auto', px: space[12], minHeight: size.cible, alignItems: 'center',
      scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' }, overscrollBehavior: 'contain',
    }}>
      {lignes.map((l) => (
        <ButtonBase
          key={l.id}
          onClick={() => onChoisir(l)}
          aria-label={`Placer ${l.nom}, ${l.portions} part${l.portions > 1 ? 's' : ''}`}
          sx={{
            ...textStyles['corps-fort'], fontSize: 14, height: size.cible, maxWidth: 220, flexShrink: 0, px: space[12],
            gap: '6px', borderRadius: radius.inner, bgcolor: 'chip', color: 'ink', ...focusContour,
            boxShadow: surbrillance[`aCuisiner:${l.id}`] ? 'inset 0 0 0 2px var(--ink)' : 'none',
            transition: avecRetour(`box-shadow ${DURATION.effacement}ms ${EASE}`),
          }}
        >
          <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.nom}</Box>
          <Box component="span" sx={{ fontWeight: 400, color: 'muted' }}>{`x${l.portions}`}</Box>
        </ButtonBase>
      ))}
      {!lignes.length && (
        <Typography variant="secondaire" sx={{ color: 'muted', px: space[4] }}>
          Rien à cuisiner. Ajoute un plat depuis l’onglet Plats.
        </Typography>
      )}
    </Box>
  </Carte>
)

export default BandeauACuisiner
