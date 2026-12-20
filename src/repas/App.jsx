// Avant le router : son écouteur popstate doit passer après celui des transitions de page.
import '../lib/viewTransition'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createHashRouter, Outlet, RouterProvider, useLocation } from 'react-router-dom'
import { Global } from '@emotion/react'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { useApparence } from '../hooks/useApparence'
import supabase from '../lib/supabase'
import { fetchAccess, hasModule } from '../lib/access'
import { estErreurReseau } from '../lib/reseau'
import MessageProvider from '../ui/MessageProvider'
import AuthGate from '../components/AuthGate'
import ChargementRepas from './ChargementRepas'
import EcranSysteme from '../components/EcranSysteme'
import BarreOnglets from '../ui/BarreOnglets'
import EnTete from './EnTete'
import { abonnerActions, lireActions } from '../ui/actionsOnglet'
import Menus from './Menus'
import Courses from './Courses'
import Plats from './Plats'
import ComptePage from './ComptePage'
import { ONGLETS } from './onglets'
import { CompteCtx } from '../lib/compteCtx'
import { getFoyer } from './donnees'
import { lireCopie, ouvrir, ouvrirHorsLigne, suivre } from './magasin'
import { useClavier } from './useClavier'
import { HAUTEUR_ECRAN } from '../lib/hauteurEcran'
import StylesGlobaux from '../ui/StylesGlobaux'
import { THEMES, ThemeCairn } from '../ui/themeCairn'
import Boite from '../ui/Boite'

// PWA Repas, servie sur /repas/ : onglets dans le fragment (#/courses) pour qu'un
// rechargement retombe toujours sur /repas/, que GitHub Pages sert tel quel.

// Barre d'onglets et barre du haut sur les onglets seulement (pas sur la page Compte).
// La barre du haut reste montée d'un onglet à l'autre : son titre glisse dans le sens
// de l'onglet choisi et ses trois points se replient ou se déplient.
const Racine = () => {
  const { pathname } = useLocation()
  const index = ONGLETS.findIndex((o) => o.chemin === pathname)
  const actions = useSyncExternalStore(abonnerActions, lireActions)
  const [sens, setSens] = useState(1)
  const [indexVu, setIndexVu] = useState(index)
  if (index !== indexVu) {
    setIndexVu(index)
    if (index >= 0 && indexVu >= 0) setSens(index > indexVu ? 1 : -1)
  }
  return (
    <Boite sx={{
      height: HAUTEUR_ECRAN, overflow: 'hidden',
      '& > *': { overscrollBehavior: 'contain' },
    }}>
      {index >= 0 && <EnTete titre={ONGLETS[index].libelle} actions={actions} sensTitre={sens} />}
      <Outlet />
      {index >= 0 && <BarreOnglets onglets={ONGLETS} />}
    </Boite>
  )
}

// Comme une app iOS : un appui long ne sélectionne pas de texte et n'ouvre ni loupe
// ni menu (feuilles comprises, montées sur body). Les champs restent sélectionnables.
// Aucun calque d'appui non plus : un élément touché ne change pas de couleur (il
// grandit toujours un peu, comme partout).
const sansSelection = {
  body: { userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' },
  'input, textarea': { userSelect: 'text', WebkitUserSelect: 'text', WebkitTouchCallout: 'default' },
  '.appuyable:active::after': { opacity: '0 !important' },
}

const Erreur = () => (
  <EcranSysteme
    titre="Cette page n'a pas pu s'afficher"
    phrase="Recharge l'app pour reprendre."
    bouton="Recharger"
    onClick={() => window.location.assign('/repas/')}
  />
)

const router = createHashRouter([{
  element: <Racine />,
  errorElement: <Erreur />,
  children: [
    { path: '/', element: <Menus /> },
    { path: '/courses', element: <Courses /> },
    { path: '/plats', element: <Plats /> },
    { path: '/compte', element: <ComptePage /> },
  ],
}])

const ouvrirCairn = () => window.location.assign('/')

/**
 * Droits du compte (module Repas) et foyer, lus ensemble sous la même barre.
 * Sans module ou sans foyer : écran système, aucun onglet.
 */
const Acces = ({ user, apparence, children }) => {
  const [etat, setEtat] = useState(null)
  const courant = etat?.userId === user.id ? etat : null

  useEffect(() => {
    let annule = false
    // Droits et foyer lus ensemble, puis ses données : les onglets arrivent remplis.
    // Sans réseau, l'app repart de la dernière copie gardée sur le téléphone.
    const lire = async () => {
      try {
        const [acces, foyer] = await Promise.all([fetchAccess(user.id), getFoyer()])
        if (foyer && hasModule(acces, 'repas')) await ouvrir({ userId: user.id, acces, foyer })
        return { ...acces, foyer }
      } catch (err) {
        const copie = estErreurReseau(err) ? await lireCopie(user.id) : null
        if (!copie) throw err
        await ouvrirHorsLigne(copie)
        return { ...copie.acces, foyer: copie.foyer }
      }
    }
    lire().then(
      (acces) => { if (!annule) setEtat({ ...acces, userId: user.id }) },
      (err) => {
        console.error('[repas] droits', err)
        if (!annule) setEtat({ userId: user.id, error: true })
      },
    )
    return () => { annule = true }
  }, [user.id])

  // Changements de l'autre membre, file d'écritures et relecture au retour au premier plan.
  const foyerId = courant?.foyer?.id
  useEffect(() => (foyerId ? suivre(foyerId) : undefined), [foyerId])

  if (!courant) return <ChargementRepas />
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
  if (!hasModule(courant, 'repas')) {
    return (
      <EcranSysteme
        titre="Repas n'est pas activé"
        phrase="Ce module n'est pas attribué à ton compte."
        bouton="Ouvrir le Cairn"
        onClick={ouvrirCairn}
      />
    )
  }
  if (!courant.foyer) {
    return (
      <EcranSysteme
        titre="Aucun foyer"
        phrase="Ton compte n'est rattaché à aucun foyer pour l'instant."
        bouton="Ouvrir le Cairn"
        onClick={ouvrirCairn}
      />
    )
  }
  return <CompteCtx.Provider value={{ user, apparence, access: courant }}>{children}</CompteCtx.Provider>
}

const App = () => {
  const [user, setUser] = useState(null)
  useClavier()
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
      <Global styles={sansSelection} />
      <MessageProvider>
        <AuthGate chargement={<ChargementRepas />}>
          {user ? (
            <Acces user={user} apparence={apparence}>
              <RouterProvider router={router} />
            </Acces>
          ) : <ChargementRepas />}
        </AuthGate>
      </MessageProvider>
    </ThemeCairn>
  )
}

export default App
