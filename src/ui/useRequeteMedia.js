import { useCallback, useSyncExternalStore } from 'react'

// Requête média lue en JavaScript (remplace useMediaQuery de MUI) : vraie tant que
// `requete` correspond, suivie à chaque changement (rotation de l'écran).
const media = (requete) => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(requete) : null)

export const useRequeteMedia = (requete) => {
  const subscribe = useCallback((callback) => {
    const m = media(requete)
    if (!m) return () => {}
    m.addEventListener('change', callback)
    return () => m.removeEventListener('change', callback)
  }, [requete])
  const getSnapshot = useCallback(() => media(requete)?.matches ?? false, [requete])
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
