import { Box, ButtonBase, Typography } from '@mui/material'
import { border, space, textStyles } from '../../styles/tokens'
import Carte from '../../ui/Carte'
import Pastille from '../../ui/Pastille'
import { appuiLigne, focusContourInterieur } from '../../ui/appui'
import { colonneConnexion, etiquetteLigne } from './comptes'

// Trois colonnes : E-mail (coupé s'il est long), État (pastille seulement s'il y a
// lieu), Connexion (« mar 8 déc »).
const COLONNES = { display: 'grid', gridTemplateColumns: '1fr auto 84px', alignItems: 'center', gap: space[8], px: space[16] }
const filet = { borderTop: `${border.filet} solid`, borderColor: 'line' }
const enTete = { ...textStyles.etiquette, color: 'muted' }

/** Tableau des comptes de l'Administration (variante A) : une ligne de 44 px par compte, qui ouvre sa fiche. */
const TableauComptes = ({ comptes, moi, disabled, onOuvrir }) => (
  <Carte sansMarge role="table" aria-label="Comptes">
    <Box role="row" sx={{ ...COLONNES, py: space[8] }}>
      <Typography role="columnheader" component="span" sx={enTete}>E-mail</Typography>
      <Typography role="columnheader" component="span" sx={enTete}>État</Typography>
      <Typography role="columnheader" component="span" sx={{ ...enTete, textAlign: 'right' }}>Connexion</Typography>
    </Box>
    {comptes.map((c) => {
      const etat = etiquetteLigne(c, moi)
      return (
        <ButtonBase
          key={c.id}
          role="row"
          disabled={disabled}
          onClick={() => onOuvrir(c.id)}
          sx={{ ...COLONNES, width: '100%', minHeight: '44px', textAlign: 'left', ...filet, ...appuiLigne, ...focusContourInterieur }}
        >
          <Typography role="cell" variant="corps" noWrap sx={{ minWidth: 0 }}>{c.email ?? c.id}</Typography>
          <Box role="cell" sx={{ display: 'flex' }}>
            {etat && <Pastille variante={etat === 'Toi' ? 'pleine' : 'contour'} sx={{ py: '1px' }}>{etat}</Pastille>}
          </Box>
          <Typography role="cell" variant="secondaire" sx={{ color: 'muted', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
            {colonneConnexion(c)}
          </Typography>
        </ButtonBase>
      )
    })}
  </Carte>
)

export default TableauComptes
