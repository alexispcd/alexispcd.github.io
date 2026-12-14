import { space, textStyles } from '../../../styles/tokens'
import { formatClock } from '../dates'
import PastillesExercice from '../session/PastillesExercice'
import BarreDecompte from './BarreDecompte'
import LigneCote from './LigneCote'
import NomExercice from './NomExercice'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

const unite = { ...textStyles['titre-barre'], color: 'muted' }

/**
 * Écran d'un exercice dans le player, sans photo : nom (ouvre la fiche), pastilles de
 * matériel, puis les répétitions (« 12 rép. », côté « Gauche · 1 / 2 ») ou le décompte
 * (« sur 0:50 », « en pause · sur 0:50 » et le chiffre en muted, barre sans transition).
 * `commandes` : les boutons, sous le contenu en portrait, à droite en paysage.
 */
const EcranExercice = ({ step, kg, bands, enPause, restant, fraction, paysage, onFiche, commandes }) => {
  const chrono = step.advance === 'auto'
  const valeur = chrono ? formatClock(restant) : String(step.reps)
  const sous = chrono ? `${enPause ? 'en pause · ' : ''}sur ${formatClock(step.duration_sec)}` : 'rép.'
  const nom = step.exercise?.name ?? step.slug
  const pastilles = <PastillesExercice slug={step.slug} kg={kg} bands={bands} />

  if (paysage) {
    return (
      <Boite sx={{ display: 'flex', gap: space[24], flex: '1 1 0', minHeight: 0 }}>
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8], flex: '1 1 0', minWidth: 0, minHeight: 0 }}>
          <NomExercice nom={nom} paysage onClick={onFiche} />
          {pastilles}
          <Boite sx={{ flex: '1 1 0', display: 'flex', alignItems: 'center', gap: space[12], minHeight: 0 }}>
            <Texte
              component="span"
              sx={{ ...textStyles['chiffre-player-moyen'], fontVariantNumeric: 'tabular-nums', color: chrono && enPause ? 'muted' : 'ink' }}
            >
              {valeur}
            </Texte>
            <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8], flex: '1 1 0', minWidth: 0 }}>
              <Texte component="span" sx={{ ...unite, fontVariantNumeric: 'tabular-nums' }}>{sous}</Texte>
              <LigneCote side={step.side} />
              {chrono && <BarreDecompte fraction={fraction} />}
            </Boite>
          </Boite>
        </Boite>
        <Boite sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', width: '300px', flexShrink: 0 }}>
          {commandes}
        </Boite>
      </Boite>
    )
  }

  return (
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[16], flex: '1 1 0', minHeight: 0 }}>
      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12], flex: '1 1 0', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
        <NomExercice nom={nom} onClick={onFiche} />
        {pastilles}
        <Boite sx={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: space[12] }}>
          {chrono ? (
            <>
              <Texte
                component="span"
                sx={{ ...textStyles['chiffre-player'], fontVariantNumeric: 'tabular-nums', color: enPause ? 'muted' : 'ink' }}
              >
                {valeur}
              </Texte>
              <Texte variant="secondaire" component="span" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{sous}</Texte>
              <LigneCote side={step.side} />
              <BarreDecompte fraction={fraction} />
            </>
          ) : (
            <>
              <Boite component="span" sx={{ display: 'flex', alignItems: 'baseline', gap: space[8] }}>
                <Texte component="span" sx={{ ...textStyles['chiffre-player'], fontVariantNumeric: 'tabular-nums' }}>{valeur}</Texte>
                <Texte component="span" sx={unite}>{sous}</Texte>
              </Boite>
              <LigneCote side={step.side} />
            </>
          )}
        </Boite>
      </Boite>
      {commandes}
    </Boite>
  )
}

export default EcranExercice
