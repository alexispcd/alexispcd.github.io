// Avant le router : son écouteur popstate doit passer après celui des transitions de page.
import '../lib/viewTransition'
import { useEffect, useMemo, useState } from 'react'
import { createHashRouter, Outlet, RouterProvider } from 'react-router-dom'
import { Box, CssBaseline, ThemeProvider } from '@mui/material'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import createTheme from '../styles/theme'
import { useApparence } from '../hooks/useApparence'
import supabase from '../lib/supabase'
import { fetchAccess, hasModule } from '../lib/access'
import MessageProvider from '../ui/MessageProvider'
import AuthGate from '../components/AuthGate'
import FullScreenLoader from '../components/FullScreenLoader'
import EcranSysteme from '../components/EcranSysteme'
import Accueil from './Accueil'
import { prechargerTaches } from './liste'
import ReglagesPage from './ReglagesPage'
import RecurrencePage from './RecurrencePage'
import ComptePage from './ComptePage'
import { CompteCtx } from '../lib/compteCtx'
import { HAUTEUR_ECRAN } from '../lib/hauteurEcran'

// PWA Tâches, servie sur /taches/ : routes dans le fragment (#/reglages) pour qu'un
// rechargement retombe toujours sur /taches/, que GitHub Pages sert tel quel.

const Racine = () => (
  <Box sx={{
    height: HAUTEUR_ECRAN, overflow: 'hidden', pt: 'env(safe-area-inset-top, 0px)',
    '& > *': { overscrollBehavior: 'contain' },
  }}>
    <Outlet />
  </Box>
)

const Erreur = () => (
  <EcranSysteme
    titre="Cette page n'a pas pu s'afficher"
    phrase="Recharge l'app pour reprendre."
    bouton="Recharger"
    onClick={() => window.location.assign('/taches/')}
  />
)

const router = createHashRouter([{
  element: <Racine />,
  errorElement: <Erreur />,
  children: [
    { path: '/', element: <Accueil /> },
    { path: '/reglages', element: <ReglagesPage /> },
    { path: '/reglages/recurrence', element: <RecurrencePage /> },
    { path: '/compte', element: <ComptePage /> },
  ],
}])

/**
 * Droits du compte : le module Tâches doit lui être attribué. Les tâches sont lues en
 * même temps, sous la même barre : l'accueil arrive rempli, sans seconde attente.
 */
const Acces = ({ user, apparence, children }) => {
  const [acces, setAcces] = useState(null)
  const courant = acces?.userId === user.id ? acces : null

  useEffect(() => {
    let annule = false
    Promise.all([fetchAccess(user.id), prechargerTaches()]).then(
      ([a]) => { if (!annule) setAcces(a) },
      (err) => {
        console.error('[taches] droits', err)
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
  if (!hasModule(courant, 'taches')) {
    return (
      <EcranSysteme
        titre="Tâches n'est pas activé"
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
  const theme = useMemo(() => createTheme(dark), [dark])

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
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <MessageProvider>
        <AuthGate>
          {user ? (
            <Acces user={user} apparence={apparence}>
              <RouterProvider router={router} />
            </Acces>
          ) : <FullScreenLoader />}
        </AuthGate>
      </MessageProvider>
    </ThemeProvider>
  )
}

export default App
