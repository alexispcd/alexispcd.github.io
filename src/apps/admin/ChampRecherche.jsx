import { radius, size, space, textStyles } from '../../styles/tokens'
import BoutonIcone from '../../ui/BoutonIcone'
import { Croix, Loupe } from '../../ui/Icones'
import Boite from '../../ui/Boite'
import Champ from '../../ui/Champ'

/** Champ « Rechercher un e-mail », au niveau des cartes (même dessin que la recherche de Repas) ; toute la ligne met le focus. */
const ChampRecherche = ({ valeur, onChange }) => (
  <Boite component="label" sx={{
    cursor: 'text', height: size.ligne, display: 'flex', alignItems: 'center', gap: space[8], flexShrink: 0,
    pl: space[16], pr: space[4], borderRadius: radius.card, bgcolor: 'surface', color: 'muted',
  }}>
    <Loupe taille={20} />
    <Champ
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
  </Boite>
)

export default ChampRecherche
