import { useEffect, useState } from 'react'
import { Box, ButtonBase, Typography } from '@mui/material'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import { HEADER_HEIGHT } from '../../components/AppHeader'
import PageEchecChargement from '../../components/PageEchecChargement'
import { DUREES } from '../../lib/durees'
import { formatShortDayAnnee } from '../../lib/dates'
import { getPlans } from '../../lib/training'
import { border, size, space, textStyles } from '../../styles/tokens'
import Page from '../../ui/Page'
import Carte from '../../ui/Carte'
import Pastille from '../../ui/Pastille'
import BarreAttente from '../../ui/BarreAttente'
import { useFinAttente } from '../../ui/useFinAttente'
import { appuiLigne, focusContourInterieur } from '../../ui/appui'
import { formatGoalTime, raceDistanceLabel } from './constants'
import { lignePlan } from './historiquePlans'

// Ligne d'un plan passé : filet line entre deux lignes, dans les marges de 16 px.
const LIGNE_SX = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: space[12],
  width: '100%',
  minHeight: size.ligneDouble,
  py: space[12],
  px: space[16],
  boxSizing: 'border-box',
  textAlign: 'left',
  color: 'ink',
  '[data-ligne] + &::before': {
    content: '""',
    position: 'absolute',
    top: 0,
    left: space[16],
    right: space[16],
    height: border.filet,
    backgroundColor: 'var(--line)',
  },
  ...appuiLigne,
  ...focusContourInterieur,
}

const LignePlan = ({ plan, onClick }) => {
  const l = lignePlan(plan, { raceDistanceLabel, formatShortDayAnnee, formatGoalTime })
  return (
    <ButtonBase data-ligne="" onClick={onClick} sx={LIGNE_SX}>
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: '1 1 0', minWidth: 0, gap: space[2] }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: space[8], minWidth: 0 }}>
          <Typography variant="corps-fort" component="span" noWrap sx={{ minWidth: 0 }}>{plan.race_name}</Typography>
          <Pastille variante={l.termine ? 'pleine' : 'contour'}>{l.etat}</Pastille>
        </Box>
        <Typography variant="secondaire" component="span" sx={{ color: 'muted' }}>{l.course}</Typography>
        <Typography variant="legende" component="span" sx={{ color: 'muted' }}>{l.suivi}</Typography>
      </Box>
      {(l.temps || l.objectif) && (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0 }}>
          {l.temps
            ? (
              <>
                <Typography component="span" sx={{ ...textStyles.chiffre, fontVariantNumeric: 'tabular-nums' }}>{l.temps}</Typography>
                {l.objectif && <Typography variant="legende" component="span" sx={{ color: 'muted' }}>objectif {l.objectif}</Typography>}
              </>
            )
            : <Typography variant="corps-fort" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{l.objectif}</Typography>}
        </Box>
      )}
    </ButtonBase>
  )
}

/**
 * Historique des plans (lot T3, /training/historique) : plans terminés ou archivés,
 * une ligne par plan, un tap ouvre son dashboard en lecture seule. Le plan en cours
 * n'y figure pas ; l'historique des séances est une autre page (/historique).
 */
const HistoriquePlans = () => {
  const navigate = useAppNavigate()
  const [etat, setEtat] = useState({ statut: 'chargement', plans: [], essai: 0 })
  const attente = useFinAttente(etat.statut === 'chargement')

  useEffect(() => {
    let annule = false
    getPlans()
      .then((plans) => { if (!annule) setEtat((e) => ({ ...e, statut: 'pret', plans })) })
      .catch((err) => {
        console.error('[HistoriquePlans] chargement :', err)
        if (!annule) setEtat((e) => ({ ...e, statut: 'echec' }))
      })
    return () => { annule = true }
  }, [etat.essai])

  if (attente.visible) {
    return (
      <Box sx={{ height: '100%', pt: `${HEADER_HEIGHT}px` }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Box>
    )
  }

  if (etat.statut === 'echec') {
    return (
      <PageEchecChargement
        titre="Impossible de charger tes plans"
        onReessayer={() => setEtat((e) => ({ ...e, statut: 'chargement', essai: e.essai + 1 }))}
      />
    )
  }

  if (etat.plans.length === 0) {
    return (
      <Page>
        <Carte sx={{ gap: space[4] }}>
          <Typography variant="titre-barre" component="h1" sx={{ fontWeight: 700, pt: space[4], px: space[4] }}>Aucun plan terminé</Typography>
          <Typography variant="secondaire" sx={{ color: 'muted', px: space[4], pb: space[4] }}>
            Tes plans terminés ou archivés apparaîtront ici.
          </Typography>
        </Carte>
      </Page>
    )
  }

  return (
    <Page>
      <Typography variant="etiquette" component="h2" sx={{ color: 'muted', px: space[4] }}>Plans passés</Typography>
      <Carte sansMarge>
        {etat.plans.map((p) => (
          <LignePlan key={p.id} plan={p} onClick={() => navigate(`/training/plan/${p.id}`, { direction: 'forward', state: { retour: '/training/historique' } })} />
        ))}
      </Carte>
    </Page>
  )
}

export default HistoriquePlans
