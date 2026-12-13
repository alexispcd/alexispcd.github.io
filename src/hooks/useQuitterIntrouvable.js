import { useCallback } from 'react'
import { useMessage } from '../ui/useMessage'
import { useAppNavigate } from './useAppNavigate'

export const SEANCE_DISPARUE = "Cette séance n'existe plus."
export const PLAN_DISPARU = "Ce plan n'existe plus."

/**
 * Page dont la séance ou le plan n'existe plus (supprimé, régénéré, lien périmé,
 * geste retour) : elle se remplace par son parent et le dit dans un Message, au lieu
 * d'une carte d'échec dont « Réessayer » échouerait toujours.
 */
export const useQuitterIntrouvable = () => {
  const navigate = useAppNavigate()
  const { afficher } = useMessage()
  return useCallback((cible, texte) => {
    afficher(texte)
    navigate(cible, { replace: true, direction: 'back' })
  }, [navigate, afficher])
}
