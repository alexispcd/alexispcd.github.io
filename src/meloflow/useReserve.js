import { useEffect, useState } from 'react'
import { useFinAttente } from '../ui/useFinAttente'
import { useImagesPretes } from './images'
import { chargerReserve, useMagasin } from './magasin'

/**
 * Réserve lue à l'ouverture (onglet Titres, fiche, créateur) : { reserve, attente, echec, relire }.
 * `images(reserve)` : pochettes à attendre en plus avant d'afficher la page (2 s au plus).
 */
export const useReserve = (images) => {
  const { reserve } = useMagasin()
  const [echec, setEchec] = useState(false)
  const pretes = useImagesPretes(reserve && images ? images(reserve) : [])
  const attente = useFinAttente((!reserve || !pretes) && !echec)

  useEffect(() => {
    if (reserve || echec) return
    chargerReserve().catch((err) => {
      console.error('[meloflow] réserve :', err)
      setEchec(true)
    })
  }, [reserve, echec])

  return { reserve, attente, echec, relire: () => setEchec(false) }
}
