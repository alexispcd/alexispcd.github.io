import { space, textStyles } from '../../../styles/tokens'
import Bouton from '../../../ui/Bouton'
import { formatClock } from '../dates'
import BarreDecompte from './BarreDecompte'
import { estRecuperation, pauseContext, pauseTitle } from './labels'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

const titreSx = { fontSize: '22px', lineHeight: '26px', fontWeight: 700 }
const reglageSx = { ...textStyles['corps-fort'], flex: '0 0 72px', px: 0 }

/**
 * Écran d'une pause (préparation, transition, récupération) : titre et contexte,
 * décompte, -15 s et +15 s sur une récupération seulement, barre sans transition,
 * puis la carte « Ensuite » (`carte`). `commandes` : les boutons, en bas en portrait,
 * sous la colonne de gauche en paysage, la carte à droite.
 */
const EcranPause = ({ step, restant, fraction, paysage, onMoins, onPlus, carte, commandes }) => {
  const reglable = estRecuperation(step)
  const decompte = (
    <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[8] }}>
      <Texte component="span" sx={{ ...textStyles['chiffre-player-moyen'], flex: '1 1 0', fontVariantNumeric: 'tabular-nums' }}>
        {formatClock(restant)}
      </Texte>
      {reglable && (
        <>
          <Bouton variante="chip" niveau="page" onClick={onMoins} aria-label="15 secondes de moins" sx={reglageSx}>-15 s</Bouton>
          <Bouton variante="chip" niveau="page" onClick={onPlus} aria-label="15 secondes de plus" sx={reglageSx}>+15 s</Bouton>
        </>
      )}
    </Boite>
  )

  if (paysage) {
    return (
      <Boite sx={{ display: 'flex', gap: space[24], flex: '1 1 0', minHeight: 0 }}>
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8], flex: '1 1 0', minWidth: 0 }}>
          <Boite sx={{ display: 'flex', alignItems: 'baseline', gap: space[12] }}>
            <Texte component="h2" sx={titreSx}>{pauseTitle(step)}</Texte>
            <Texte variant="secondaire" component="span" sx={{ color: 'muted' }}>{pauseContext(step)}</Texte>
          </Boite>
          {decompte}
          <BarreDecompte fraction={fraction} />
          <Boite sx={{ flex: '1 1 0' }} />
          {commandes}
        </Boite>
        {carte && <Boite sx={{ display: 'flex', width: '340px', flexShrink: 0, minHeight: 0, alignItems: 'flex-start' }}>{carte}</Boite>}
      </Boite>
    )
  }

  return (
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[16], flex: '1 1 0', minHeight: 0 }}>
      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12], flex: '1 1 0', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[2] }}>
          <Texte component="h2" sx={titreSx}>{pauseTitle(step)}</Texte>
          <Texte variant="secondaire" component="span" sx={{ color: 'muted' }}>{pauseContext(step)}</Texte>
        </Boite>
        {decompte}
        <BarreDecompte fraction={fraction} />
        {carte}
      </Boite>
      {commandes}
    </Boite>
  )
}

export default EcranPause
