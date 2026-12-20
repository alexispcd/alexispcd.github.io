// Avant le router : son écouteur popstate doit passer après celui des transitions de page.
import '../lib/viewTransition'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createHashRouter, Outlet, RouterProvider, useLocation } from 'react-router-dom'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { useApparence } from '../hooks/useApparence'
import supabase from '../lib/supabase'
import { fetchAccess, hasModule } from '../lib/access'
import MessageProvider from '../ui/MessageProvider'
import AuthGate from '../components/AuthGate'
import FullScreenLoader from '../components/FullScreenLoader'
import EcranSysteme from '../components/EcranSysteme'
import { prechargerConnexion } from './spotify'
import ComptePage from './ComptePage'
import Import from './Import'
import Tops from './Tops'
import OngletPlaylists from './OngletPlaylists'
import OngletStats from './OngletStats'
import OngletTitres from './OngletTitres'
import TitresVerifier from './TitresVerifier'
import FicheTitre from './FicheTitre'
import OngletReglages from './OngletReglages'
import PlaylistMois from './PlaylistMois'
import PlaylistMood from './PlaylistMood'
import BarreOnglets from '../ui/BarreOnglets'
import { abonnerActions, lireActions } from '../ui/actionsOnglet'
import EnTete from './EnTete'
import { useAuRetour } from '../ui/useAuRetour'
import { useMessage } from '../ui/useMessage'
import { ONGLETS } from './onglets'
import { charger, oublier, relireSansBarre, useMagasin } from './magasin'
import { lireRetourSpotify } from './connexion'
import { CompteCtx } from '../lib/compteCtx'
import { HAUTEUR_ECRAN } from '../lib/hauteurEcran'
import StylesGlobaux from '../ui/StylesGlobaux'
import { THEMES, ThemeCairn } from '../ui/themeCairn'
import Boite from '../ui/Boite'

// PWA Meloflow, servie sur /meloflow/ : routes dans le fragment (#/compte) pour qu'un
// rechargement retombe toujours sur /meloflow/, que GitHub Pages sert tel quel.

// Retour de l'autorisation Spotify, lu une fois au chargement puis retiré de l'adresse.
// L'échec n'est dit qu'une fois.
const retourSpotify = lireRetourSpotify(window.location.search)
let echecADire = retourSpotify ? !retourSpotify.ok : false
if (retourSpotify) {
  const { pathname, hash } = window.location
  window.history.replaceState(window.history.state, '', `${pathname}${retourSpotify.search}${hash}`)
}

/**
 * Racine : état partagé lu une fois (repris de l'ouverture), relu sans barre au
 * retour au premier plan (après l'autorisation dans une feuille Safari, app
 * installée), barre du haut et barre d'onglets sur les quatre onglets seulement :
 * la barre du haut reste montée d'un onglet à l'autre, son titre glisse.
 */
const Racine = () => {
  const { pathname } = useLocation()
  const { status } = useMagasin()
  const { afficher } = useMessage()
  const index = ONGLETS.findIndex((o) => o.chemin === pathname)
  const onglet = index >= 0
  const actions = useSyncExternalStore(abonnerActions, lireActions)
  const [sens, setSens] = useState(1)
  const [indexVu, setIndexVu] = useState(index)
  if (index !== indexVu) {
    setIndexVu(index)
    if (index >= 0 && indexVu >= 0) setSens(index > indexVu ? 1 : -1)
  }

  useEffect(() => {
    if (status === 'loading') charger()
  }, [status])

  useEffect(() => {
    if (!echecADire) return
    echecADire = false
    afficher('La connexion à Spotify n\'a pas abouti. Réessaie.')
  }, [afficher])

  useAuRetour(relireSansBarre, { desactive: status !== 'ready' })

  return (
    <Boite sx={{
      height: HAUTEUR_ECRAN, overflow: 'hidden',
      '& > *': { overscrollBehavior: 'contain' },
    }}>
      {onglet && <EnTete titre={ONGLETS[index].libelle} actions={actions} sensTitre={sens} />}
      <Outlet />
      {onglet && <BarreOnglets onglets={ONGLETS} />}
    </Boite>
  )
}

const Erreur = () => (
  <EcranSysteme
    titre="Cette page n'a pas pu s'afficher"
    phrase="Recharge l'app pour reprendre."
    bouton="Recharger"
    onClick={() => window.location.assign('/meloflow/')}
  />
)

const router = createHashRouter([{
  element: <Racine />,
  errorElement: <Erreur />,
  children: [
    { path: '/', element: <OngletPlaylists /> },
    { path: '/titres', element: <OngletTitres /> },
    { path: '/titres/verifier', element: <TitresVerifier /> },
    { path: '/titre/:id', element: <FicheTitre /> },
    { path: '/stats', element: <OngletStats /> },
    { path: '/reglages', element: <OngletReglages /> },
    { path: '/playlist/:mois?', element: <PlaylistMois /> },
    { path: '/mood/:id', element: <PlaylistMood /> },
    { path: '/compte', element: <ComptePage /> },
    { path: '/import', element: <Import /> },
    { path: '/tops/:quoi', element: <Tops /> },
  ],
}])

/**
 * Droits du compte : le module Meloflow doit lui être attribué. L'état de la connexion
 * Spotify est lu en même temps, sous la même barre : l'accueil arrive rempli.
 */
const Acces = ({ user, apparence, children }) => {
  const [acces, setAcces] = useState(null)
  const courant = acces?.userId === user.id ? acces : null

  useEffect(() => {
    let annule = false
    oublier()
    Promise.all([fetchAccess(user.id), prechargerConnexion()]).then(
      ([a]) => { if (!annule) setAcces(a) },
      (err) => {
        console.error('[meloflow] droits', err)
        if (!annule) setAcces({ userId: user.id, error: true })
      },
    )
    return () => { annule = true }
  }, [user.id])

  if (!courant) return <FullScreenLoader />
  if (courant.error) {
    return (
      <EcranSysteme
        titre="Tes accès n'ont pas pu être chargés"
        phrase="Vérifie ta connexion, puis réessaie."
        bouton="Réessayer"
        onClick={() => window.location.reload()}
      />
    )
  }
  if (!hasModule(courant, 'meloflow')) {
    return (
      <EcranSysteme
        titre="Meloflow n'est pas activé"
        phrase="Ce module n'est pas attribué à ton compte."
        bouton="Ouvrir le Cairn"
        onClick={() => window.location.assign('/')}
      />
    )
  }
  return <CompteCtx.Provider value={{ user, apparence, access: courant }}>{children}</CompteCtx.Provider>
}

const App = () => {
  const [user, setUser] = useState(null)
  const apparence = useApparence(user)
  const { dark } = apparence

  useEffect(() => {
    supabase.auth.getUser().then(({ data, error }) => {
      if (isAuthRetryableFetchError(error)) return
      setUser(data.user ?? null)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  return (
    <ThemeCairn value={THEMES[dark ? 'dark' : 'light']}>
      <StylesGlobaux dark={dark} />
      <MessageProvider>
        <AuthGate>
          {user ? (
            <Acces user={user} apparence={apparence}>
              <RouterProvider router={router} />
            </Acces>
          ) : <FullScreenLoader />}
        </AuthGate>
      </MessageProvider>
    </ThemeCairn>
  )
}

export default App
