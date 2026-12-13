import { useEffect, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { space } from '../../../styles/tokens'
import Page from '../../../ui/Page'
import Carte from '../../../ui/Carte'
import BarreProgression from '../../../ui/BarreProgression'
import { countPlanWeeks } from '../../../lib/training'
import { libelleSemaines, nombreSemaines } from '../wizard/draft'

// Relecture du nombre de semaines écrites pendant la génération (même rythme que le
// suivi du statut, subscribeToPlan).
const RYTHME_MS = 4000

/**
 * Génération d'un plan, sur sa page (lot T3) : carte « Génération de ton plan »,
 * BarreProgression et « 4 semaines sur 7 ». La fonction écrit les semaines par blocs
 * de 4 (generate-plan/index.ts, CHUNK_WEEKS) : la barre avance bloc par bloc.
 * Le total vient du même découpage que le serveur (weeks.ts).
 * Régénération (lot T4, `regen_from_week` posé) : « Régénération de ton plan », seules
 * les semaines à partir de `regen_from_week` comptent.
 */
const CarteGeneration = ({ plan }) => {
  const depuis = plan.regen_from_week ?? null
  const semaines = nombreSemaines(plan.start_date, plan.race_date)
  const total = Math.max(1, depuis ? semaines - depuis + 1 : semaines)
  const [faites, setFaites] = useState(0)
  const mot = depuis ? 'régénération' : 'génération'

  useEffect(() => {
    let annule = false
    const lire = () => countPlanWeeks(plan.id, depuis)
      .then((n) => { if (!annule) setFaites(n) })
      .catch((e) => console.error('[CarteGeneration]', e.message))
    lire()
    const t = setInterval(lire, RYTHME_MS)
    return () => { annule = true; clearInterval(t) }
  }, [plan.id, depuis])

  const avance = Math.min(faites, total)
  const texte = `${avance} ${avance > 1 ? 'semaines' : 'semaine'} sur ${total}`

  return (
    <Page>
      <Carte sx={{ gap: space[14] }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[4], pt: space[4], px: space[4] }}>
          <Typography variant="titre-barre" component="h1" sx={{ fontWeight: 700 }}>{depuis ? 'Régénération de ton plan' : 'Génération de ton plan'}</Typography>
          <Typography variant="secondaire" sx={{ color: 'muted' }}>
            {plan.race_name} · {libelleSemaines(total)}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[8], px: space[4] }}>
          <BarreProgression valeur={avance} max={total} label={texte} />
          <Typography variant="corps-fort">{texte}</Typography>
        </Box>
        <Typography variant="secondaire" sx={{ color: 'muted', px: space[4], pb: space[4] }}>
          {`Tu peux fermer l'app, la ${mot} continue.`}
        </Typography>
      </Carte>
    </Page>
  )
}

export default CarteGeneration
