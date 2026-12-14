import { space } from '../../../styles/tokens'
import Carte from '../../../ui/Carte'
import Pastille from '../../../ui/Pastille'
import { TRISET_FOCUS_LABELS } from '../../../../supabase/functions/_shared/strength/rules.ts'
import { resumeComposition } from '../accueil'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

const themesDe = (composition) => composition.supersets
  .map((s) => TRISET_FOCUS_LABELS[s.focus])
  .filter(Boolean)

/** Carte « Prochaine séance » : la suggestion, ou la séance déjà créée et pas encore faite. */
const ProchaineSeance = ({ phrase, titre, composition, children }) => (
  <Boite component="section" sx={{ display: 'flex', flexDirection: 'column', gap: space[12] }}>
    <Texte variant="titre-barre" component="h2">Prochaine séance</Texte>
    <Carte sx={{ gap: space[12] }}>
      <Texte variant="secondaire" sx={{ color: 'muted' }}>{phrase}</Texte>
      <Texte variant="titre-section" component="p">{titre}</Texte>
      {composition.supersets.length > 0 && (
        <Boite sx={{ display: 'flex', flexWrap: 'wrap', gap: space[8] }}>
          {themesDe(composition).map((t, i) => <Pastille key={`${t}-${i}`}>{t}</Pastille>)}
        </Boite>
      )}
      <Texte variant="secondaire" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>
        {resumeComposition(composition.intensity, composition.supersets.length)}
      </Texte>
      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], pt: space[4] }}>
        {children}
      </Boite>
    </Carte>
  </Boite>
)

export default ProchaineSeance
