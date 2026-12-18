import { useEffect, useState } from 'react'
import { useFinAttente } from '../ui/useFinAttente'
import { chargerReserve, useMagasin } from './magasin'

/** Réserve lue à l'ouverture (onglet Titres, fiche, créateur) : { reserve, attente, echec, relire }. */
export const useReserve = () => {
  const { reserve } = useMagasin()
  const [echec, setEchec] = useState(false)
  const attente = useFinAttente(!reserve && !echec)

  useEffect(() => {
    if (reserve || echec) return
    chargerReserve().catch((err) => {
      console.error('[meloflow] réserve :', err)
      setEchec(true)
    })
  }, [reserve, echec])

  return { reserve, attente, echec, relire: () => setEchec(false) }
}
