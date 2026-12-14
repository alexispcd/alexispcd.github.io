import { useEffect, useState } from 'react'
import { space } from '../styles/tokens'
import { DUREES } from '../lib/durees'
import Carte from '../ui/Carte'
import LigneSaisie from '../ui/LigneSaisie'
import BarreAttente from '../ui/BarreAttente'
import { useAction } from '../ui/useAction'
import { activerRappels, desactiverRappels, etatRappels } from './notifications'
import { testerNotification } from './donnees'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import Interrupteur from '../ui/Interrupteur'

const PHRASES = {
  installer: "Ajoute Tâches à l'écran d'accueil (Partager, puis Sur l'écran d'accueil) et ouvre-la de là pour recevoir les rappels.",
  indisponible: "Cet appareil ne peut pas recevoir les rappels.",
  refuses: "Les notifications sont refusées pour Tâches : réactive-les dans Réglages, Notifications, Tâches.",
}

const echecActivation = (e) => (e?.code === 'refuses'
  ? 'Les notifications ont été refusées.'
  : e?.body?.code === 'notifications_non_configurees'
    ? "Les rappels ne sont pas encore configurés côté serveur."
    : "Les rappels n'ont pas pu être activés. Réessaie.")

/** Rappels sur cet appareil : interrupteur, rappel de test, ou la raison s'ils sont impossibles. */
const BlocRappels = () => {
  const [etat, setEtat] = useState('chargement')

  useEffect(() => {
    let annule = false
    etatRappels().then(
      (e) => { if (!annule) setEtat(e) },
      (err) => {
        console.error('[taches] état des rappels', err)
        if (!annule) setEtat('indisponible')
      },
    )
    return () => { annule = true }
  }, [])

  const bascule = useAction({
    attente: etat === 'actifs' ? 'Arrêt des rappels' : 'Activation des rappels',
    duree: DUREES.actionCourte,
    echec: etat === 'actifs' ? "Les rappels n'ont pas pu être arrêtés. Réessaie." : echecActivation,
  })
  const test = useAction({
    attente: 'Envoi du rappel de test',
    duree: DUREES.actionCourte,
    succes: ({ envoyes }) => (envoyes > 0 ? 'Rappel de test envoyé.' : "Aucun appareil n'a reçu le rappel."),
    echec: (e) => (e?.body?.code === 'notifications_non_configurees'
      ? "Les rappels ne sont pas encore configurés côté serveur."
      : "Le rappel de test n'a pas pu partir. Réessaie."),
  })

  const basculer = async () => {
    const actifs = etat === 'actifs'
    // La permission doit être demandée dans le geste : activerRappels part tout de suite.
    const { ok } = await bascule.lancer(() => (actifs ? desactiverRappels() : activerRappels()))
    if (ok) setEtat(actifs ? 'inactifs' : 'actifs')
    else if (!actifs && typeof Notification !== 'undefined' && Notification.permission === 'denied') setEtat('refuses')
  }

  if (etat === 'chargement') return null

  if (PHRASES[etat]) {
    return (
      <Carte>
        <Texte variant="secondaire" sx={{ color: 'muted' }}>{PHRASES[etat]}</Texte>
      </Carte>
    )
  }

  return (
    <>
      <Carte sansMarge>
        <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[12], minHeight: '64px', px: space[16] }}>
          <Boite sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <Texte variant="corps" component="label" htmlFor="rappels-interrupteur">Rappels sur cet appareil</Texte>
            <Texte variant="secondaire" sx={{ color: 'muted' }}>18h en semaine, 9h le week-end, s&apos;il reste des tâches</Texte>
          </Boite>
          <Interrupteur
            id="rappels-interrupteur"
            checked={etat === 'actifs'}
            onChange={basculer}
            disabled={bascule.enCours}
          />
        </Boite>
        {etat === 'actifs' && (
          <LigneSaisie type="action" libelle="Envoyer un rappel de test" onClick={() => test.lancer(testerNotification)} />
        )}
      </Carte>
      <BarreAttente place="carte" {...bascule.barre} />
      <BarreAttente place="carte" {...test.barre} />
    </>
  )
}

export default BlocRappels
