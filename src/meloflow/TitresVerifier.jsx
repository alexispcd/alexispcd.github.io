import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { HAUT_BARRE } from '../components/AppHeader'
import { DUREES } from '../lib/durees'
import { space } from '../styles/tokens'
import Page from '../ui/Page'
import BarreAttente from '../ui/BarreAttente'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import EnTete from './EnTete'
import ListeTitres from './ListeTitres'
import EchecTitres from './EchecTitres'
import { useReserve } from './useReserve'
import { usePositionDefilement } from '../ui/usePositionDefilement'
import { aVerifier, listeTitres } from './moods'

/**
 * Titres à vérifier (`#/titres/verifier`) : ceux que le modèle a classés avec une
 * confiance basse, ni modifiés ni validés, les plus écoutés d'abord. Un titre
 * validé ou modifié quitte la liste.
 */
const TitresVerifier = () => {
  const navigate = useAppNavigate()
  const location = useLocation()
  const { reserve, attente, echec, relire } = useReserve()
  const titres = useMemo(() => (reserve ? listeTitres(reserve.filter(aVerifier)) : []), [reserve])
  const brancherPosition = usePositionDefilement('meloflow-defilement-verifier', Boolean(reserve) && !attente.visible)
  const retour = () => (location.key === 'default' ? navigate('/titres', { replace: true, direction: 'back' }) : navigate(-1))

  if (attente.visible) {
    return (
      <>
        <EnTete titre="À vérifier" onBack={retour} />
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.reserveMeloflow} {...attente} />
        </Boite>
      </>
    )
  }

  return (
    <>
      <EnTete titre="À vérifier" onBack={retour} />
      <Page refZone={brancherPosition}>
        {echec && <EchecTitres onReessayer={relire} />}
        {!echec && titres.length === 0 && (
          <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>Plus aucun titre à vérifier.</Texte>
        )}
        {!echec && <ListeTitres cle="verifier" titres={titres} />}
      </Page>
    </>
  )
}

export default TitresVerifier
