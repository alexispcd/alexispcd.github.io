import { Box, InputBase } from '@mui/material'
import { radius, size, space, textStyles } from '../../styles/tokens'
import BoutonIcone from '../../ui/BoutonIcone'
import { Croix, Loupe } from '../../ui/Icones'

/** Champ « Rechercher un e-mail », au niveau des cartes (même dessin que la recherche de Repas). */
const ChampRecherche = ({ valeur, onChange }) => (
  <Box sx={{
    height: size.ligne, display: 'flex', alignItems: 'center', gap: space[8], flexShrink: 0,
    pl: space[16], pr: space[4], borderRadius: radius.card, bgcolor: 'surface', color: 'muted',
  }}>
    <Loupe taille={20} />
    <InputBase
      value={valeur}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Rechercher un e-mail"
      inputProps={{
        'aria-label': 'Rechercher un e-mail', enterKeyHint: 'search', inputMode: 'email',
        autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false,
      }}
      sx={{ ...textStyles.corps, fontSize: '16px', flex: 1, minWidth: 0, color: 'ink' }}
    />
    {valeur && (
      <BoutonIcone label="Effacer la recherche" onClick={() => onChange('')} sx={{ color: 'muted' }}>
        <Croix taille={20} />
      </BoutonIcone>
    )}
  </Box>
)

export default ChampRecherche
