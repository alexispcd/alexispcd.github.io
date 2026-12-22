import { useCallback, useEffect, useRef } from 'react'
import { DURATION } from '../styles/motion'

/**
 * Rouvrir une feuille avec sa saisie quand l'envoi échoue. Les feuilles se ferment dès
 * « Enregistrer », sans attendre le serveur : `rouvrir(fn)` laisse finir la fermeture,
 * puis appelle fn, qui rouvre la feuille préremplie.
 * - occupe : vrai si autre chose est ouvert entre-temps (autre feuille, déplacement en
 *   cours). fn n'est alors pas appelée : on ne coupe pas ce que la personne fait.
 * - delai : durée de fermeture de la feuille (DOUX.fermeture pour une feuille douce).
 * La feuille rouverte dit pourquoi avec `alerte` (FeuilleFlottante) : le Message passe
 * sous son voile.
 * Page quittée avant la réponse : rien ne se rouvre, le Message d'échec suffit.
 */
export const useRouvrir = (occupe, delai = DURATION.close) => {
  const occupeRef = useRef(occupe)
  const minuterie = useRef(null)
  const parti = useRef(false)

  useEffect(() => { occupeRef.current = occupe })
  useEffect(() => {
    parti.current = false
    return () => {
      parti.current = true
      clearTimeout(minuterie.current)
    }
  }, [])

  return useCallback((fn) => {
    if (parti.current) return
    clearTimeout(minuterie.current)
    minuterie.current = setTimeout(() => { if (!occupeRef.current) fn() }, delai)
  }, [delai])
}
