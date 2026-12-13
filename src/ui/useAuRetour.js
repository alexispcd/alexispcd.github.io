import { useEffect, useEffectEvent } from 'react'

/**
 * Retour de l'app au premier plan (rouverte le lendemain, retour depuis une autre
 * app) : `relire()` part sans barre, comme l'accueil de Tâches ; un échec garde ce
 * qui est affiché (détail en console). `desactive` : pas de relecture (chargement
 * pas fini, action en cours), pour ne pas changer la page sous une attente.
 */
export const useAuRetour = (relire, { desactive = false } = {}) => {
  const surRetour = useEffectEvent(() => {
    if (desactive || document.visibilityState !== 'visible') return
    Promise.resolve()
      .then(relire)
      .catch((e) => console.error('[retour au premier plan] relecture :', e))
  })
  useEffect(() => {
    const ecoute = () => surRetour()
    document.addEventListener('visibilitychange', ecoute)
    return () => document.removeEventListener('visibilitychange', ecoute)
  }, [])
}
