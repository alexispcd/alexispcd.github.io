import { createBrowserRouter, RouterProvider, Outlet, useLocation, useMatches } from 'react-router-dom'
import { useCallback, useMemo, useState, useEffect } from 'react'
import { TitreCtx } from './ui/titrePage'
import { ThemeProvider, CssBaseline, Box } from '@mui/material'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { useApparence } from './hooks/useApparence'
import createTheme from './styles/theme'
import Home from './apps/home/Home'
import { moduleRoutes } from './apps/registry'
import AuthGate from './components/AuthGate'
import AccessGate from './components/AccessGate'
import FullScreenLoader from './components/FullScreenLoader'
import RouteError from './components/RouteError'
import AppHeader from './components/AppHeader'
import { initialeDe } from './lib/compteCtx'
import UpdatePrompt from './components/UpdatePrompt'
import MessageProvider from './ui/MessageProvider'
import supabase from './lib/supabase'
import { AppCtx, useAppCtx } from './lib/context'
import { fetchAccess, publishAccess, clearAccess } from './lib/access'
import { clearDataCache } from './lib/pwa'
import { useAppNavigate } from './hooks/useAppNavigate'
import { useRetourConnexion } from './hooks/useRetourConnexion'
import { prechargerAccueil } from './apps/home/prechargement'
import { viderPassages } from './lib/passage'
import { HAUTEUR_ECRAN } from './lib/hauteurEcran'

const AppLayout = () => {
  const { headerActions, headerTitre, headerPastille, headerTitreBarre, headerSousTitre, overlay, user } = useAppCtx()
  const matches = useMatches()
  const lastMatch = matches.at(-1)
  const handle = lastMatch?.handle ?? {}
  const location = useLocation()
  const navigate = useAppNavigate()
  // Retour d'une connexion OAuth (?source=&connexion=), sur n'importe quelle page.
  useRetourConnexion()

  // backTo peut être une string ou une fonction (params) => string (route dynamique).
  const backTo = typeof handle.backTo === 'function'
    ? handle.backTo(lastMatch?.params ?? {})
    : handle.backTo

  // Retour d'où l'on vient quand la page a été ouverte avec state.retour (Compte vers
  // Administration, Accueil vers Administration), sinon backTo. Toujours animé vers
  // l'arrière : la profondeur du chemin ne dit pas le sens (/admin vers /compte).
  // state.retourEtat : état rendu à la page cible, pour qu'elle garde son propre
  // retour (séance ouverte depuis l'Historique, voir src/lib/retour.js).
  // state.retour = -1 : le chevron dépile l'étape d'historique, comme le geste retour
  // (liste d'exercices ouverte sur le même chemin que Modifier, lot R7).
  const cible = location.state?.retour ?? backTo
  const retourEtat = location.state?.retourEtat
  const handleBack = cible !== undefined
    ? () => navigate(cible, { direction: 'back', ...(retourEtat !== undefined ? { state: retourEtat } : {}) })
    : undefined
  // Bouton compte sur toutes les pages, sauf Compte et ses sous-pages : Compte revient
  // à la page d'où on l'ouvre, qui garde son propre état de retour.
  const compte = location.pathname.startsWith('/compte') ? undefined : {
    initiale: initialeDe(user),
    onClick: () => navigate('/compte', {
      direction: 'forward',
      state: { retour: `${location.pathname}${location.search}`, retourEtat: location.state ?? undefined },
    }),
  }
  // Accueil : pas de barre, l'en-tête de la page défile avec elle.
  const barre = !overlay && !handle.sansBarre
  const titre = headerTitreBarre ?? handle.title ?? null

  // Grands titres de page à l'écran (GrandTitre, par id) : la barre montre le titre en
  // capsule quand aucun ne l'est (chaque GrandTitre se retire en se démontant).
  const [titresVisibles, setTitresVisibles] = useState(() => new Set())
  const signaler = useCallback((id, visible) => {
    setTitresVisibles((avant) => {
      if (avant.has(id) === visible) return avant
      const apres = new Set(avant)
      if (visible) apres.add(id)
      else apres.delete(id)
      return apres
    })
  }, [])
  const titrePage = useMemo(
    () => ({ titre: barre ? titre : null, sousTitre: barre ? headerSousTitre : null, signaler }),
    [barre, titre, headerSousTitre, signaler],
  )

  return (
    <TitreCtx.Provider value={titrePage}>
    <Box sx={{ position: 'relative', height: HAUTEUR_ECRAN, overflow: 'hidden' }}>
      {/* viewport-fit=cover et black-translucent (config C, voir CLAUDE.md, section PWA
          iOS) : la page va du haut de l'écran (sous l'heure, où iOS floute ce qui
          défile) jusqu'en bas. Chaque page gère ses marges haute (HAUT_BARRE, ou l'inset
          haut sur l'Accueil) et basse, et défile dans son propre conteneur en height
          100%, rebond gardé dans la page (overscroll-behavior contain sur l'enfant direct). */}
      <Box sx={{
        height: '100%', overflow: 'hidden',
        '& > *': { overscrollBehavior: 'contain' },
      }}>
        <Outlet />
      </Box>
      {/* Masquée pendant qu'un overlay plein écran (player d'un module) occupe l'écran :
          elle flotte au-dessus de tout et son bouton retour se superposerait aux
          contrôles de l'overlay. Aucun fond : boutons flottants (AppHeader). */}
      {barre && (
        <AppHeader
          titre={titre}
          titreVisible={titresVisibles.size > 0}
          pastille={headerPastille}
          actions={headerActions}
          titreActions={headerTitre}
          onBack={handleBack}
          compte={compte}
          // zIndex 1200 : sous les Dialog MUI (1300) pour que le backdrop recouvre la barre.
          // pt : l'inset haut, les boutons sont 16 px plus bas (hors de la bande floutée).
          // viewTransitionName : capturée à part, elle reste immobile pendant les transitions de page.
          sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1200, pt: 'env(safe-area-inset-top, 0px)', viewTransitionName: 'app-header' }}
        />
      )}
    </Box>
    </TitreCtx.Provider>
  )
}

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    // Premier chargement d'une route (lien profond, retour OAuth Coros) : loader
    // plein ecran tant que l'acces et le chunk de la page ne sont pas arrives.
    hydrateFallbackElement: <FullScreenLoader />,
    children: [
      { path: '/', element: <Home />, handle: { sansBarre: true } },
      ...moduleRoutes(),
    ],
  },
])

const App = () => {
  const [user, setUser] = useState(null)
  const apparence = useApparence(user)
  const { dark } = apparence
  // Actions de la barre du haut et titre facultatif de leur feuille, posés par la page.
  // Options facultatives : `pastille` (texte d'une Pastille à contour avant les trois
  // points), `titreBarre` (remplace handle.title) et `sousTitre` (sous-ligne du grand
  // titre de la page). Tout est remis à zéro par
  // setHeaderActions([]) au nettoyage de l'effet de la page.
  const [header, setHeader] = useState({ actions: [], titre: null, pastille: null, titreBarre: null, sousTitre: null })
  // Stable : les pages la mettent dans les dépendances de leur effet.
  const setHeaderActions = useCallback((actions, titre, options = {}) => {
    setHeader({
      actions: actions ?? [],
      titre: titre ?? null,
      pastille: options.pastille ?? null,
      titreBarre: options.titreBarre ?? null,
      sousTitre: options.sousTitre ?? null,
    })
  }, [])
  // Vrai quand un overlay plein écran est monté : le header applicatif s'efface.
  const [overlay, setOverlay] = useState(false)
  const theme = useMemo(() => createTheme(dark), [dark])
  // Droits du compte connecté ({ userId, role, modules } ou { userId, error }).
  const [loadedAccess, setLoadedAccess] = useState(null)
  // Ignoré tant qu'il appartient à un autre compte : rechargé à chaque changement d'utilisateur.
  const access = loadedAccess?.userId === user?.id ? loadedAccess : null

  useEffect(() => {
    // Hors ligne, getUser() échoue sur l'appel réseau et renverrait user null alors que la
    // session locale est valide : cet échec réseau est ignoré, la session locale arrive
    // par onAuthStateChange (INITIAL_SESSION). Un refus du serveur garde son effet.
    supabase.auth.getUser().then(({ data, error }) => {
      if (isAuthRetryableFetchError(error)) return
      setUser(data.user ?? null)
    })
    // Dernier compte vu : le cache hors ligne (indexé par URL, pas par compte) est vidé
    // à la déconnexion et au passage d'un compte à un autre.
    let lastUserId = null
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUserId = session?.user?.id ?? null
      if (event === 'SIGNED_OUT' || (lastUserId && nextUserId && nextUserId !== lastUserId)) {
        clearDataCache()
        viderPassages()
      }
      if (nextUserId) lastUserId = nextUserId
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    // Les loaders de route attendent le nouvel accès plutôt que de lire l'ancien.
    clearAccess()
    if (!user?.id) return
    let cancelled = false
    // Ouverture sur l'Accueil : le bloc « Aujourd'hui » est lu sous la même
    // FullScreenLoader que les droits (une seule barre, l'Accueil arrive rempli).
    const surAccueil = window.location.pathname === '/'
    fetchAccess(user.id).then(
      (next) => (surAccueil ? prechargerAccueil(user.id, next).then(() => next) : next),
    ).then(
      (next) => {
        if (cancelled) return
        publishAccess(next)
        setLoadedAccess(next)
        // Le router survit au changement de compte : on rejoue les gardes de route.
        router.revalidate()
      },
      (err) => {
        console.error('fetchAccess error:', err)
        if (!cancelled) setLoadedAccess({ userId: user.id, error: true })
      },
    )
    return () => { cancelled = true }
  }, [user?.id])

  // Recharge l'accès du compte courant sans changement de compte (l'admin a modifié
  // ses propres modules) : même publication que ci-dessus, la home et les gardes de
  // route se mettent à jour sans recharger la page. Lève en cas d'échec.
  const refreshAccess = async () => {
    if (!user?.id) return
    const next = await fetchAccess(user.id)
    publishAccess(next)
    setLoadedAccess(next)
    router.revalidate()
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {/* Messages en bas de l'écran (useMessage), au-dessus d'AuthGate pour servir aussi à l'écran de connexion. */}
      <MessageProvider>
        <AppCtx.Provider value={{
          apparence, user, access, refreshAccess,
          headerActions: header.actions, headerTitre: header.titre,
          headerPastille: header.pastille, headerTitreBarre: header.titreBarre, headerSousTitre: header.sousTitre, setHeaderActions,
          overlay, setOverlay,
        }}>
          <AuthGate>
            <AccessGate>
              <RouterProvider router={router} />
            </AccessGate>
          </AuthGate>
          <UpdatePrompt />
        </AppCtx.Provider>
      </MessageProvider>
    </ThemeProvider>
  )
}

export default App
