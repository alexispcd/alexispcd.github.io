import { useState } from 'react'
import { keyframes } from '@emotion/react'
import { HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import { DUREES } from '../lib/durees'
import Page from '../ui/Page'
import BarreAttente from '../ui/BarreAttente'
import { useEspaceBarre } from '../ui/useBarre'
import { useFinAttente } from '../ui/useFinAttente'
import { usePositionDefilement } from '../ui/usePositionDefilement'
import { lireChangementOnglet } from '../ui/changementOnglet'
import { EASE } from '../styles/motion'
import Boite from '../ui/Boite'
import { useActionsOnglet } from '../ui/actionsOnglet'
import { charger, useMagasin } from './magasin'

// Apparition d'un onglet touché dans la barre : fondu et 8 px de montée, 260 ms.
const apparait = keyframes`from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; }`
const APPARITION = {
  animation: `${apparait} 260ms ${EASE} both`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
}

/**
 * Page d'un onglet de Meloflow (la barre du haut est celle de la Racine) : barre de chargement tant que
 * l'état partagé n'est pas lu, carte d'échec, sinon `children(etat)` avec la place
 * de la barre d'onglets gardée en bas. Arrivée par la barre d'onglets : la page
 * apparaît en fondu (retour d'Alexis du 18 décembre 2026), pas la barre du haut. Position de défilement
 * gardée au retour d'une sous-page (`pret` : vrai une fois le contenu là).
 */
const Onglet = ({ titre, actions, pret = true, children }) => {
  const etat = useMagasin()
  const attente = useFinAttente(etat.status === 'loading')
  const espace = useEspaceBarre()
  const [apparition] = useState(lireChangementOnglet)
  // La barre du haut est posée par la Racine : l'onglet lui passe ses trois points.
  useActionsOnglet(etat.status === 'ready' ? actions : undefined)
  const brancherPosition = usePositionDefilement(`meloflow-defilement-${titre}`, etat.status === 'ready' && !attente.visible && pret)

  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" duree={DUREES.sources} {...attente} />
      </Boite>
    )
  }

  return (
    <Page sx={{ pb: espace, ...(apparition ? APPARITION : null) }} refZone={brancherPosition}>
      {etat.status === 'error' ? (
        <CarteSysteme
          titre="Ta connexion Spotify n'a pas pu être lue"
          phrase="Vérifie ta connexion, puis réessaie."
          bouton="Réessayer"
          onClick={charger}
        />
      ) : children(etat)}
    </Page>
  )
}

export default Onglet
