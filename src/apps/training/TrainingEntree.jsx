import { useState, useEffect } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Box } from '@mui/material'
import { HEADER_HEIGHT } from '../../components/AppHeader'
import PageEchecChargement from '../../components/PageEchecChargement'
import BarreAttente from '../../ui/BarreAttente'
import { useFinAttente } from '../../ui/useFinAttente'
import { DUREES } from '../../lib/durees'
import { getCurrentPlan } from '../../lib/training'
import { cles, reprendre } from '../../lib/passage'
import PlanDashboard from './dashboard/PlanDashboard'
import TrainingHome from './TrainingHome'

// Lecture de l'entrée : le plan courant complet, ou null.
const charger = async () => ({ plan: await getCurrentPlan() })

/**
 * Route /training (lot T1b) : une seule lecture et une seule barre, sans redirection.
 * - Plan courant (en cours, en génération ou en échec) : le dashboard sur place.
 * - Aucun plan : l'écran sans plan (TrainingHome).
 * - ?view=history : ancienne adresse de l'Historique des plans, renvoyée vers
 *   /training/historique (lot T3).
 * Pas d'actions de barre du haut ici : chaque enfant pose les siennes.
 */
const TrainingEntree = () => {
  const [searchParams] = useSearchParams()
  const historique = searchParams.get('view') === 'history'

  // statut : 'chargement', 'pret' ou 'echec' ; essai relance la lecture.
  // Plan courant déposé par la page d'avant (assistant, Modifier le plan) : affiché
  // sans lecture ni barre.
  const [etat, setEtat] = useState(() => {
    const plan = historique ? null : reprendre(cles.planCourant)
    return plan
      ? { statut: 'pret', plan, essai: 0 }
      : { statut: 'chargement', plan: null, essai: 0 }
  })
  const attente = useFinAttente(etat.statut === 'chargement')

  useEffect(() => {
    if (historique || etat.statut !== 'chargement') return undefined
    let annule = false
    charger()
      .then(({ plan }) => {
        if (!annule) setEtat((e) => ({ ...e, statut: 'pret', plan }))
      })
      .catch((err) => {
        console.error('[TrainingEntree] chargement :', err)
        if (!annule) setEtat((e) => ({ ...e, statut: 'echec' }))
      })
    return () => { annule = true }
  }, [historique, etat.essai, etat.statut])

  // Remet l'entrée en chargement et relit tout : le dashboard ou l'écran sans plan
  // sont démontés, sans état périmé (plan archivé, plan en échec supprimé).
  const relancer = () => setEtat((e) => ({ statut: 'chargement', plan: null, essai: e.essai + 1 }))

  if (historique) return <Navigate to="/training/historique" replace />

  if (attente.visible) {
    return (
      <Box sx={{ height: '100%', pt: `${HEADER_HEIGHT}px` }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Box>
    )
  }

  if (etat.statut === 'echec') {
    return <PageEchecChargement titre="Impossible de charger Training" onReessayer={relancer} />
  }

  if (etat.plan) return <PlanDashboard planInitial={etat.plan} onPlanQuitte={relancer} />
  return <TrainingHome />
}

export default TrainingEntree
