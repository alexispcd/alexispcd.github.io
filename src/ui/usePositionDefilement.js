import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const lire = (cle) => {
  try {
    const valeur = Number(sessionStorage.getItem(cle))
    return Number.isFinite(valeur) ? valeur : 0
  } catch {
    return 0
  }
}
const ecrire = (cle, valeur) => {
  try {
    sessionStorage.setItem(cle, String(Math.round(valeur)))
  } catch {
    // Stockage indisponible (navigation privée) : la page repartira en haut.
  }
}
const effacer = (cle) => {
  try {
    sessionStorage.removeItem(cle)
  } catch {
    // Rien à effacer.
  }
}

/**
 * Position de défilement d'une page (Historique, Historique des plans, dashboard Training, accueil Renfo),
 * gardée dans sessionStorage quand on la quitte et reprise au retour : geste retour ou
 * navigate(-1) (POP), ou chevron d'une page ouverte avec
 * `retourEtat: { ...state, reprise: true }`. Arrivée ordinaire : en haut, position effacée.
 * - cle : clé de la page dans sessionStorage.
 * - affichee : vrai une fois le contenu là (après la barre de chargement).
 * Renvoie `brancher`, ref à poser sur la zone qui défile.
 */
export const usePositionDefilement = (cle, affichee) => {
  const location = useLocation()
  const navigationType = useNavigationType()
  const [reprendre] = useState(() => Boolean(location.state?.reprise) || navigationType === 'POP')
  const zone = useRef(null)
  const position = useRef(null)
  const repris = useRef(false)

  useEffect(() => {
    if (!reprendre) effacer(cle)
  }, [cle, reprendre])

  useLayoutEffect(() => {
    if (!affichee || !reprendre || repris.current || !zone.current) return
    repris.current = true
    zone.current.scrollTop = lire(cle)
  }, [affichee, reprendre, cle])

  // Dernière position lue au défilement, écrite en quittant la page.
  useEffect(() => {
    const derniere = position
    return () => {
      if (derniere.current != null) ecrire(cle, derniere.current)
    }
  }, [cle])

  const surDefilement = useCallback(() => {
    if (zone.current) position.current = zone.current.scrollTop
  }, [])

  return useCallback((el) => {
    if (zone.current) zone.current.removeEventListener('scroll', surDefilement)
    zone.current = el
    if (el) el.addEventListener('scroll', surDefilement, { passive: true })
  }, [surDefilement])
}
