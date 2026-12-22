import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { radius, space, textStyles } from '../styles/tokens'
import { DUREES } from '../lib/durees'
import Page from '../ui/Page'
import Carte from '../ui/Carte'
import BarreEnvoi from '../ui/BarreEnvoi'
import GardeChangements from '../ui/GardeChangements'
import Compteur from '../ui/Compteur'
import ControleSegmente from '../ui/ControleSegmente'
import { useAction } from '../ui/useAction'
import EnTete from './EnTete'
import { aujourdhuiLocal, libelleRecurrence } from './jours'
import { creerRecurrence } from './donnees'
import Champ from '../ui/Champ'
import ManqueChamp from '../ui/ManqueChamp'
import Texte from '../ui/Texte'

const champ = {
  ...textStyles.corps, fontSize: '16px', bgcolor: 'chip', borderRadius: radius.inner,
  px: space[12], py: space[12], width: '100%',
}

const UNITES = [
  { valeur: 'day', libelle: 'Jours' },
  { valeur: 'week', libelle: 'Semaines' },
  { valeur: 'month', libelle: 'Mois' },
]

const EFFORTS = [
  { valeur: 1, libelle: '1 point' },
  { valeur: 2, libelle: '2 points' },
  { valeur: 3, libelle: '3 points' },
]

const Etiquette = ({ children, htmlFor }) => (
  <Texte variant="etiquette" component="label" htmlFor={htmlFor} sx={{ color: 'muted' }}>{children}</Texte>
)

/** Nouvelle tâche récurrente : créée à chaque échéance par le passage de la nuit. */
const RecurrencePage = () => {
  const navigate = useAppNavigate()
  const location = useLocation()
  const [origine] = useState(() => ({
    title: '', points: 1, unite: 'month', nombre: 1, debut: aujourdhuiLocal(),
  }))
  const [saisie, setSaisie] = useState(origine)
  // Envoi lancé : la garde se lève avant le retour.
  const [parti, setParti] = useState(false)
  const change = Object.keys(origine).some((c) => saisie[c] !== origine[c])
  const changer = (champs) => setSaisie((s) => ({ ...s, ...champs }))
  const retour = () => (location.key === 'default' ? navigate('/reglages', { replace: true, direction: 'back' }) : navigate(-1))

  const envoi = useAction({
    attente: 'Création de la récurrence',
    duree: DUREES.actionCourte,
    succes: 'Tâche récurrente ajoutée.',
    echec: "La tâche récurrente n'a pas pu être ajoutée. Réessaie.",
  })

  const aujourdhui = aujourdhuiLocal()
  const raison = saisie.title.trim() === ''
    ? "Écris ce qu'il faut faire."
    : !saisie.debut || saisie.debut < aujourdhui ? "Choisis une date à partir d'aujourd'hui." : null

  const envoyer = async () => {
    setParti(true)
    const { ok } = await envoi.lancer(() => creerRecurrence({
      title: saisie.title.trim(),
      points: saisie.points,
      interval_unit: saisie.unite,
      interval_count: saisie.nombre,
      next_on: saisie.debut,
    }))
    if (ok) retour()
    else setParti(false)
  }

  const bas = (
    <BarreEnvoi
      raison={raison}
      champ={saisie.title.trim() ? 'recurrence-debut' : 'recurrence-titre'}
      attente={envoi.barre}
      secondaire={{ libelle: 'Annuler', onClick: retour }}
      onEnvoyer={envoyer}
    >
      Ajouter
    </BarreEnvoi>
  )

  return (
    <>
    <Page bas={bas} sx={{ pointerEvents: envoi.enCours ? 'none' : 'auto' }}>
      <EnTete titre="Tâche récurrente" onBack={retour} />
      <Carte sx={{ gap: space[8] }}>
        <Etiquette htmlFor="recurrence-titre">Quoi</Etiquette>
        <Champ
          id="recurrence-titre"
          value={saisie.title}
          onChange={(e) => changer({ title: e.target.value.slice(0, 200) })}
          placeholder="Payer la facture d'eau"
          autoFocus
          sx={champ}
        />
        <ManqueChamp champ="recurrence-titre" />
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette>Revient</Etiquette>
        <ControleSegmente label="Unité" options={UNITES} valeur={saisie.unite} onChange={(unite) => changer({ unite })} />
        <Compteur
          libelle={libelleRecurrence(saisie.unite, saisie.nombre)}
          valeur={saisie.nombre}
          min={1}
          max={365}
          onChange={(nombre) => changer({ nombre })}
          labelMoins="Intervalle plus court"
          labelPlus="Intervalle plus long"
        />
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette htmlFor="recurrence-debut">Première fois</Etiquette>
        <Champ
          id="recurrence-debut"
          type="date"
          value={saisie.debut}
          inputProps={{ min: aujourdhui }}
          onChange={(e) => changer({ debut: e.target.value })}
          sx={champ}
        />
        <ManqueChamp champ="recurrence-debut" />
        <Texte variant="secondaire" sx={{ color: 'muted' }}>
          Chaque fois, la tâche est créée avec cette date pour échéance.
        </Texte>
      </Carte>

      <Carte sx={{ gap: space[8] }}>
        <Etiquette>Effort</Etiquette>
        <ControleSegmente label="Effort" options={EFFORTS} valeur={saisie.points} onChange={(points) => changer({ points })} />
      </Carte>
    </Page>
    <GardeChangements actif={change && !parti} titre="Ta tâche récurrente n'est pas enregistrée." />
    </>
  )
}

export default RecurrencePage
