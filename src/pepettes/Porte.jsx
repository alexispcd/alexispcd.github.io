import { useEffect, useState } from 'react'
import { Global } from '@emotion/react'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { useApparence } from '../hooks/useApparence'
import supabase from '../lib/supabase'
import { fetchAccess } from '../lib/access'
import { estErreurReseau } from '../lib/reseau'
import MessageProvider from '../ui/MessageProvider'
import AuthGate from '../components/AuthGate'
import FullScreenLoader from '../components/FullScreenLoader'
import EcranSysteme from '../components/EcranSysteme'
import { CLE_ACCES, decider } from './acces'
import StylesGlobaux from '../ui/StylesGlobaux'
import { THEMES, ThemeCairn } from '../ui/themeCairn'
import Boite from '../ui/Boite'

// Porte de Pepettes : connexion par code et module `pepettes`, avec le thème du
// Cairn, par-dessus la page de la carte. Démontée dès que l'accès est vérifié : ses
// styles globaux (StylesGlobaux, police) partent avec elle et la carte garde les siens.

const POLICE = {
  '@font-face': {
    fontFamily: 'Schibsted Grotesk',
    fontStyle: 'normal',
    fontDisplay: 'swap',
    fontWeight: '400 900',
    src: "url('/fonts/schibsted-grotesk-latin-wght-normal-2.woff2') format('woff2')",
  },
  body: { fontFamily: "'Schibsted Grotesk', system-ui, sans-serif" },
}

const lireMemo = () => {
  try { return localStorage.getItem(CLE_ACCES) } catch { return null }
}

const ecrireMemo = (valeur) => {
  try {
    if (valeur) localStorage.setItem(CLE_ACCES, valeur)
    else localStorage.removeItem(CLE_ACCES)
  } catch { /* stockage indisponible : pas d'accès hors ligne */ }
}

const ouvrirCairn = () => window.location.assign('/')

const Acces = ({ user, onOuvrir }) => {
  const [etat, setEtat] = useState(null)
  const courant = etat?.userId === user.id ? etat.decision : null

  useEffect(() => {
    let annule = false
    fetchAccess(user.id).then(
      (acces) => {
        const decision = decider({ userId: user.id, acces })
        ecrireMemo(decision === 'ouvrir' ? user.id : null)
        if (!annule) setEtat({ userId: user.id, decision })
      },
      (err) => {
        console.error('[pepettes] droits', err)
        const decision = decider({ userId: user.id, erreur: true, reseau: estErreurReseau(err), memo: lireMemo() })
        if (!annule) setEtat({ userId: user.id, decision })
      },
    )
    return () => { annule = true }
  }, [user.id])

  useEffect(() => {
    if (courant === 'ouvrir') onOuvrir()
  }, [courant, onOuvrir])

  if (!courant || courant === 'ouvrir') return <FullScreenLoader />
  if (courant === 'sans-module') {
    return (
      <EcranSysteme
        titre="Pepettes n'est pas activé"
        phrase="Ce module n'est pas attribué à ton compte."
        bouton="Ouvrir le Cairn"
        onClick={ouvrirCairn}
      />
    )
  }
  return (
    <EcranSysteme
      titre="Tes accès n'ont pas pu être chargés"
      phrase="Vérifie ta connexion, puis réessaie."
      bouton="Réessayer"
      onClick={() => window.location.reload()}
    />
  )
}

const Porte = ({ onOuvrir }) => {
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
      <Global styles={POLICE} />
      <MessageProvider>
        <Boite sx={{ position: 'fixed', inset: 0, zIndex: 1000, overflow: 'auto', bgcolor: 'background.default' }}>
          <AuthGate>
            {user ? <Acces user={user} onOuvrir={onOuvrir} /> : <FullScreenLoader />}
          </AuthGate>
        </Boite>
      </MessageProvider>
    </ThemeCairn>
  )
}

export default Porte
