import { useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { revenir } from '../lib/retour'
import { HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import { DUREES } from '../lib/durees'
import { space } from '../styles/tokens'
import Page from '../ui/Page'
import Carte from '../ui/Carte'
import BarreAttente from '../ui/BarreAttente'
import { useFinAttente } from '../ui/useFinAttente'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import EnTete from './EnTete'
import { LignesArtistes, LignesTitres } from './Stats'
import { libellePeriode } from './stats'
import { chargerStats, periodeMemorisee } from './statsCharge'

const TITRES = { titres: 'Titres les plus écoutés', artistes: 'Artistes les plus écoutés' }

/**
 * « Tout voir » (lot M2) : les 50 premiers titres ou artistes de la période choisie
 * sur l'accueil.
 */
const Tops = () => {
  const { quoi } = useParams()
  const navigate = useAppNavigate()
  const location = useLocation()
  const [periode] = useState(periodeMemorisee)
  const [etat, setEtat] = useState({ status: 'loading', essai: 0 })
  const attente = useFinAttente(etat.status === 'loading')
  const titre = TITRES[quoi] ?? TITRES.titres

  useEffect(() => {
    if (etat.status !== 'loading') return undefined
    let annule = false
    chargerStats(periode).then((stats) => {
      if (!annule) setEtat((e) => (stats ? { ...e, status: 'ready', stats } : { ...e, status: 'error' }))
    })
    return () => { annule = true }
  }, [etat.status, etat.essai, periode])

  const retour = () => revenir(navigate, location, '/')

  if (attente.visible) {
    return (
      <>
        <EnTete titre={titre} onBack={retour} />
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
        </Boite>
      </>
    )
  }

  return (
    <>
      <EnTete titre={titre} onBack={retour} />
      <Page>
        {etat.status === 'error' ? (
          <CarteSysteme
            titre="Impossible de charger ce classement"
            phrase="Les données n'ont pas pu être chargées."
            bouton="Réessayer"
            onClick={() => setEtat((e) => ({ status: 'loading', essai: e.essai + 1 }))}
          />
        ) : (
          <>
            <Texte variant="titre-barre" sx={{ fontWeight: 700, px: space[4] }}>{libellePeriode(periode)}</Texte>
            <Carte sansMarge>
              {quoi === 'artistes'
                ? <LignesArtistes artistes={etat.stats.topArtistes} />
                : <LignesTitres titres={etat.stats.topTitres} />}
            </Carte>
          </>
        )}
      </Page>
    </>
  )
}

export default Tops
