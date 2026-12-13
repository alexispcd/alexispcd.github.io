import { InputBase } from '@mui/material'
import { radius, space, textStyles } from '../../../../styles/tokens'
import Carte from '../../../../ui/Carte'
import EnTeteEtape from './EnTeteEtape'

/** Étape 8 : remarques libres, facultatives. */
const EtapeRemarques = ({ draft, patch }) => (
  <>
    <EnTeteEtape
      titre="Des remarques ?"
      sousLigne="Facultatif. Jours sans course, blessure, contraintes : le plan en tient compte."
    />
    <Carte>
      <InputBase
        value={draft.notes}
        onChange={(e) => patch({ notes: e.target.value })}
        placeholder="Pas de séance le mercredi, genou fragile…"
        multiline
        minRows={4}
        inputProps={{ 'aria-label': 'Remarques', maxLength: 1000 }}
        sx={{
          ...textStyles.corps,
          // 16 px au moins : en dessous, Safari zoome à l'entrée dans le champ.
          fontSize: '16px',
          minHeight: '112px',
          alignItems: 'flex-start',
          bgcolor: 'chip',
          color: 'ink',
          borderRadius: radius.inner,
          p: space[12],
          '& textarea::placeholder': { color: 'var(--muted)', opacity: 1 },
        }}
      />
    </Carte>
  </>
)

export default EtapeRemarques
