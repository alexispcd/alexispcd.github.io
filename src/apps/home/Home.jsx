import { Suspense, lazy, useState } from 'react'
import InstallBanner from '../../components/InstallBanner'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import { useAppCtx } from '../../lib/context'
import { hasModule } from '../../lib/access'
import { space } from '../../styles/tokens'
import { homeModules } from '../registry'
import Page from '../../ui/Page'
import Carte from '../../ui/Carte'
import Bouton from '../../ui/Bouton'
import BoutonIcone from '../../ui/BoutonIcone'
import LigneModule from '../../ui/LigneModule'
import EnTeteAujourdhui from './EnTeteAujourdhui'
import { todayISO } from '../training/constants'
import { blocCharge, importerBloc } from './prechargement'
import { useAuRetour } from '../../ui/useAuRetour'
import Boite from '../../ui/Boite'
import Texte from '../../ui/Texte'

// Bloc chargé à part : ses calculs (Training et Renfo) restent hors du chunk d'entrée.
// Préchargé à l'ouverture de l'app (prechargement.js) : rendu alors sans Suspense.
const BlocAujourdhui = lazy(importerBloc)

// Pendant le chargement du bloc : le titre et la place des widgets, sans saut.
const PlaceAujourdhui = () => (
  <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12] }}>
    <EnTeteAujourdhui aujourdhui={todayISO()} />
    <Boite sx={{ height: '170px' }} />
  </Boite>
)

// Accueil sans barre du haut : l'en-tête et le bouton compte défilent avec la page,
// puis le bloc « Aujourd'hui » (lot A2) et la liste des modules, affichée tout de suite.
const Home = () => {
  const { access, user } = useAppCtx()
  const navigate = useAppNavigate()
  const liste = access ? homeModules(access) : []
  const admin = access?.role === 'admin'
  const initiale = user?.email?.[0]?.toUpperCase() ?? '?'
  const training = Boolean(access) && hasModule(access, 'training')
  const renfo = Boolean(access) && hasModule(access, 'renfo')
  // Retour au premier plan : le bloc « Aujourd'hui » se relit (version).
  const [version, setVersion] = useState(0)
  const [BlocPret] = useState(blocCharge)
  // Retour au premier plan (lendemain matin) : même relecture, sans loader.
  useAuRetour(() => { if (training || renfo) setVersion((v) => v + 1) })

  return (
    <Page sansBarre gap={space[24]}>
      <Boite sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: space[12], pt: space[8] }}>
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], minWidth: 0 }}>
          <Texte variant="titre-app">Le Cairn</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>Mes outils perso</Texte>
        </Boite>
        <BoutonIcone compte label="Mon compte" onClick={() => navigate('/compte', { direction: 'forward' })}>
          {initiale}
        </BoutonIcone>
      </Boite>

      <InstallBanner />

      {(training || renfo) && (
        BlocPret
          ? <BlocPret userId={user?.id} training={training} renfo={renfo} version={version} />
          : (
            <Suspense fallback={training ? <PlaceAujourdhui /> : null}>
              <BlocAujourdhui userId={user?.id} training={training} renfo={renfo} version={version} />
            </Suspense>
          )
      )}

      {liste.length > 0 ? (
        <Boite component="section" sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
          <Texte variant="titre-barre" sx={{ mb: space[4] }}>Modules</Texte>
          {liste.map((m) => (
            <LigneModule
              key={m.id}
              nom={m.name}
              description={m.description}
              logo={m.logo}
              onClick={() => (m.externe ? window.location.assign(m.path) : navigate(m.path, { direction: 'forward' }))}
            />
          ))}
        </Boite>
      ) : (
        <Carte sx={{ p: space[16], gap: space[8] }}>
          <Texte variant="titre-section">Aucun module pour l'instant</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>
            {admin
              ? 'Tu peux t\'attribuer des modules depuis l\'Administration.'
              : 'Un administrateur doit t\'attribuer un module pour que tes outils apparaissent ici.'}
          </Texte>
          {admin && (
            <Bouton
              petit
              pleineLargeur
              sx={{ mt: space[8] }}
              onClick={() => navigate('/admin', { direction: 'forward', state: { retour: '/' } })}
            >
              Ouvrir l'Administration
            </Bouton>
          )}
        </Carte>
      )}
    </Page>
  )
}

export default Home
