import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import { useAppCtx } from '../../lib/context'
import { space } from '../../styles/tokens'
import Page from '../../ui/Page'
import Carte from '../../ui/Carte'
import Bouton from '../../ui/Bouton'
import Boite from '../../ui/Boite'
import Texte from '../../ui/Texte'

/**
 * Training sans plan en cours (lot T3) : carte « Aucun plan en cours » et « Créer un
 * plan ». Les deux historiques sont dans les trois points. Un plan en génération ou
 * en échec n'arrive pas ici : TrainingEntree l'affiche sur sa page de plan.
 */
const TrainingHome = () => {
  const navigate = useAppNavigate()
  const { setHeaderActions } = useAppCtx()
  const location = useLocation()

  useEffect(() => {
    setHeaderActions([
      { label: 'Historique des séances', onClick: () => navigate('/historique', { direction: 'forward', state: { retour: `${location.pathname}${location.search}` } }) },
      { label: 'Historique des plans', onClick: () => navigate('/training/historique', { direction: 'forward' }) },
    ], 'Training')
    return () => setHeaderActions([])
  }, [navigate, setHeaderActions, location.pathname, location.search])

  return (
    <Page>
      <Carte sx={{ gap: space[14] }}>
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], pt: space[4], px: space[4] }}>
          <Texte variant="titre-barre" component="h1" sx={{ fontWeight: 700 }}>Aucun plan en cours</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>
            Choisis ta prochaine course, le plan se construit à partir de tes données.
          </Texte>
        </Boite>
        <Bouton pleineLargeur onClick={() => navigate('/training/wizard', { direction: 'forward' })}>Créer un plan</Bouton>
      </Carte>
    </Page>
  )
}

export default TrainingHome
