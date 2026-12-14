import { useEffect, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { etatSeance } from '../../../lib/retour'
import GardeChangements from '../../../ui/GardeChangements'
import { useAppNavigate } from '../../../hooks/useAppNavigate'
import { estIntrouvable } from '../../../lib/reseau'
import { SEANCE_DISPARUE, useQuitterIntrouvable } from '../../../hooks/useQuitterIntrouvable'
import { HAUT_BARRE } from '../../../components/AppHeader'
import CarteSysteme from '../../../components/CarteSysteme'
import BarreAttente from '../../../ui/BarreAttente'
import PageRessenti from '../../../ui/PageRessenti'
import { useAction } from '../../../ui/useAction'
import { useFinAttente } from '../../../ui/useFinAttente'
import { DUREES } from '../../../lib/durees'
import { emptyFeedback, toFeedbackPayload } from '../../../lib/feedback'
import { completeSession, getBands, getSession } from '../../../lib/renfo'
import { cles, deposer, reprendre } from '../../../lib/passage'
import { space } from '../../../styles/tokens'
import { effacerPosition } from '../player/position'
import GrandTitre from '../../../ui/GrandTitre'
import Boite from '../../../ui/Boite'

// Séance déposée par sa page ({ session, bands }), encore à faire : affichée sans
// lecture ni barre.
const etatInitial = (sessionId) => {
  const depot = reprendre(cles.seanceRenfo(sessionId))
  return depot?.session?.status === 'planned'
    ? { status: 'ready', sessionId, essai: 0, session: depot.session, bands: depot.bands ?? null }
    : { status: 'loading', sessionId, essai: 0 }
}

/** Page « Valider la séance » de Renfo : le ressenti seul, sans activité. */
const ValiderPage = () => {
  const { sessionId } = useParams()
  const navigate = useAppNavigate()
  const quitterIntrouvable = useQuitterIntrouvable()
  const location = useLocation()
  const pageSeance = `/renfo/session/${sessionId}`
  // État de la séance (son retour vers l'Historique), rendu après un replace.
  const etat = etatSeance(location)

  const [chargement, setChargement] = useState(() => etatInitial(sessionId))
  const [ressenti, setRessenti] = useState(emptyFeedback)
  // Validation lancée : la garde se lève avant le retour (rendu fait pendant l'attente).
  const [parti, setParti] = useState(false)
  const attente = useFinAttente(chargement.status === 'loading')
  const action = useAction({
    attente: 'Validation de ta séance',
    duree: DUREES.actionCourte,
    echec: 'La validation n\'a pas abouti. Réessaie.',
  })

  // Le retour après la validation n'a lieu que si la page est encore montée : un
  // chevron touché pendant l'attente a déjà ramené à la séance.
  const montee = useRef(false)
  useEffect(() => {
    montee.current = true
    return () => { montee.current = false }
  }, [])

  // Changement de séance : tout repart au rendu, l'effet ne fait que charger.
  if (chargement.sessionId !== sessionId) {
    setChargement(etatInitial(sessionId))
    setRessenti(emptyFeedback())
  }

  useEffect(() => {
    if (chargement.status !== 'loading') return undefined
    let annule = false
    getSession(sessionId).then(
      (s) => {
        if (annule) return
        if (s.status !== 'planned') {
          navigate(`/renfo/session/${sessionId}`, { replace: true, direction: 'back', state: etat })
          return
        }
        setChargement((c) => ({ ...c, status: 'ready', session: s }))
      },
      (e) => {
        console.error('[renfo valider] chargement :', e)
        if (annule) return
        if (estIntrouvable(e)) { quitterIntrouvable('/renfo', SEANCE_DISPARUE); return }
        setChargement((c) => ({ ...c, status: 'error' }))
      },
    )
    return () => { annule = true }
  }, [sessionId, chargement.essai, chargement.status, navigate, etat, quitterIntrouvable])

  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Boite>
    )
  }
  if (chargement.status === 'error') {
    return (
      <Boite sx={{ px: space[16], pt: `calc(${HAUT_BARRE} + ${space[16]})` }}>
        <GrandTitre sx={{ mb: space[12] }} />
        <CarteSysteme
          titre="Impossible de charger la séance"
          phrase="Les données n'ont pas pu être chargées."
          bouton="Réessayer"
          onClick={() => setChargement((c) => ({ ...c, status: 'loading', essai: c.essai + 1 }))}
        />
      </Boite>
    )
  }
  if (chargement.status !== 'ready') return null

  const { session, bands } = chargement

  const retour = () => {
    if (!montee.current) return
    if (location.key === 'default') navigate(pageSeance, { replace: true, direction: 'back', state: etat })
    else navigate(-1, { direction: 'back' })
  }

  const valider = async (feedback) => {
    // Élastiques joués d'une ancienne séance réinitialisée : gardés tels quels.
    // La séance validée (réponse de l'écriture) est passée à sa page avec les
    // élastiques, lus sous la même attente s'ils manquent : elle arrive remplie.
    setParti(true)
    const { ok, valeur } = await action.lancer(async () => {
      const faite = await completeSession(session.id, { bandsUsed: session.bands_used, feedback })
      const elastiques = bands ?? await getBands().catch((e) => {
        console.error('[renfo valider] élastiques :', e)
        return null
      })
      return { faite, elastiques }
    })
    if (!ok) { setParti(false); return }
    effacerPosition(session.id)
    if (valeur.elastiques) deposer(cles.seanceRenfo(session.id), { session: valeur.faite, bands: valeur.elastiques })
    retour()
  }

  return (
    <>
      <PageRessenti
        contexte={session.title}
        valeur={ressenti}
        onChange={setRessenti}
        onValider={valider}
        action={action}
      />
      <GardeChangements
        actif={!parti && toFeedbackPayload(ressenti) !== null}
        titre="Ton ressenti ne sera pas gardé."
        action="Quitter sans valider"
      />
    </>
  )
}

export default ValiderPage
