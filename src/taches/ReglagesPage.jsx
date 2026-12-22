import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { revenir } from '../lib/retour'
import { space } from '../styles/tokens'
import { DUREES } from '../lib/durees'
import { HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import Page from '../ui/Page'
import Carte from '../ui/Carte'
import Bouton from '../ui/Bouton'
import BarreBas from '../ui/BarreBas'
import BarreAttente from '../ui/BarreAttente'
import Compteur from '../ui/Compteur'
import LigneSaisie from '../ui/LigneSaisie'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import GardeChangements from '../ui/GardeChangements'
import { useAction } from '../ui/useAction'
import { useFinAttente } from '../ui/useFinAttente'
import { useMessage } from '../ui/useMessage'
import EnTete from './EnTete'
import { formatShortDay } from '../lib/dates'
import BlocRappels from './BlocRappels'
import { libelleRecurrence } from './jours'
import { enregistrerCapacites, getReglages, nouveauJeton, supprimerRecurrence } from './donnees'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'

const URL_FONCTION = `${import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/taches`

const Titre = ({ children }) => (
  <Texte variant="titre-section" component="h2">{children}</Texte>
)

const Bloc = ({ titre, children }) => (
  <Boite component="section" sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
    <Titre>{titre}</Titre>
    {children}
  </Boite>
)

const Code = ({ children }) => (
  <Texte component="code" variant="secondaire" sx={{
    display: 'block', bgcolor: 'chip', borderRadius: '10px', px: space[12], py: space[8],
    fontFamily: 'ui-monospace, monospace', wordBreak: 'break-all', userSelect: 'all',
  }}>
    {children}
  </Texte>
)

/** Réglages : points par jour, rappels, tâches récurrentes, Raccourci Siri (la déconnexion est sur la page Compte). */
const ReglagesPage = () => {
  const navigate = useAppNavigate()
  const location = useLocation()
  const { afficher } = useMessage()
  const [etat, setEtat] = useState({ status: 'loading', essai: 0, enregistre: null, brouillon: null, recurrences: [] })
  const attente = useFinAttente(etat.status === 'loading')
  const [feuille, setFeuille] = useState(null) // { type: 'recurrence', r } | { type: 'jeton' }
  const [jeton, setJeton] = useState(null)

  const retour = () => revenir(navigate, location, '/')

  useEffect(() => {
    let annule = false
    getReglages().then(
      ({ semaine, weekend, recurrences }) => {
        if (annule) return
        const capacites = { semaine, weekend }
        setEtat((e) => ({ ...e, status: 'ready', enregistre: capacites, brouillon: capacites, recurrences }))
      },
      (err) => {
        console.error('[taches] réglages', err)
        if (!annule) setEtat((e) => ({ ...e, status: 'error' }))
      },
    )
    return () => { annule = true }
  }, [etat.essai])

  const enregistrement = useAction({
    attente: 'Enregistrement de tes réglages',
    duree: DUREES.enregistrement,
    echec: "Tes réglages n'ont pas pu être enregistrés. Réessaie.",
  })
  const arret = useAction({
    attente: 'Arrêt de la récurrence',
    duree: DUREES.actionCourte,
    succes: 'Récurrence arrêtée.',
    echec: "La récurrence n'a pas pu être arrêtée. Réessaie.",
  })
  const creationJeton = useAction({
    attente: 'Création du jeton',
    duree: DUREES.actionCourte,
    echec: "Le jeton n'a pas pu être créé. Réessaie.",
  })

  const entete = <EnTete titre="Réglages" onBack={retour} />

  if (attente.visible) {
    return (
      <>
        {entete}
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
        </Boite>
      </>
    )
  }

  if (etat.status === 'error') {
    return (
      <>
        {entete}
        <Page>
          <CarteSysteme
            titre="Impossible de charger les réglages"
            phrase="Les données n'ont pas pu être chargées."
            bouton="Réessayer"
            onClick={() => setEtat((e) => ({ ...e, status: 'loading', essai: e.essai + 1 }))}
          />
        </Page>
      </>
    )
  }

  const { brouillon, enregistre } = etat
  const change = brouillon.semaine !== enregistre.semaine || brouillon.weekend !== enregistre.weekend
  const changer = (champs) => setEtat((e) => ({ ...e, brouillon: { ...e.brouillon, ...champs } }))

  const enregistrer = async () => {
    const { ok } = await enregistrement.lancer(() => enregistrerCapacites(brouillon.semaine, brouillon.weekend))
    if (ok) setEtat((e) => ({ ...e, enregistre: e.brouillon }))
  }

  const arreter = async (r) => {
    const { ok } = await arret.lancer(() => supprimerRecurrence(r.id))
    if (ok) setEtat((e) => ({ ...e, recurrences: e.recurrences.filter((x) => x.id !== r.id) }))
  }

  const creerJeton = async () => {
    const { ok, valeur } = await creationJeton.lancer(() => nouveauJeton())
    if (ok) setJeton(valeur.jeton)
  }

  const copier = async (texte, quoi) => {
    try {
      await navigator.clipboard.writeText(texte)
      afficher(`${quoi} copié.`)
    } catch {
      afficher(`${quoi} n'a pas pu être copié : sélectionne-le à la main.`)
    }
  }

  const bas = change ? (
    <BarreBas>
      {enregistrement.barre.visible
        ? <BarreAttente place="barre" {...enregistrement.barre} sx={{ flex: 1 }} />
        : <Bouton pleineLargeur onClick={enregistrer}>Enregistrer</Bouton>}
    </BarreBas>
  ) : null

  return (
    <>
    {entete}
    <Page bas={bas} gap={space[24]}>
      {[arret, creationJeton].map((a, i) => <BarreAttente key={i} place="carte" {...a.barre} />)}

      <Bloc titre="Points par jour">
        <Carte sx={{ gap: 0, py: space[4] }}>
          <Compteur
            libelle="En semaine"
            valeur={brouillon.semaine}
            min={1}
            max={10}
            onChange={(semaine) => changer({ semaine })}
            labelMoins="Un point de moins en semaine"
            labelPlus="Un point de plus en semaine"
          />
          <Compteur
            libelle="Le week-end"
            valeur={brouillon.weekend}
            min={1}
            max={10}
            onChange={(weekend) => changer({ weekend })}
            labelMoins="Un point de moins le week-end"
            labelPlus="Un point de plus le week-end"
            sx={{ borderTop: '1px solid', borderColor: 'line' }}
          />
        </Carte>
        <Texte variant="secondaire" sx={{ color: 'muted' }}>
          Une tâche vaut de 1 à 3 points selon l&apos;effort.
        </Texte>
      </Bloc>

      <Bloc titre="Rappels">
        <BlocRappels />
      </Bloc>

      <Bloc titre="Tâches récurrentes">
        <Carte sansMarge>
          {etat.recurrences.map((r) => (
            <LigneSaisie
              key={r.id}
              type="choix"
              libelle={r.title}
              sousLigne={`${libelleRecurrence(r.interval_unit, r.interval_count)}, prochaine le ${formatShortDay(r.next_on)}`}
              onClick={() => setFeuille({ type: 'recurrence', r })}
            />
          ))}
          <LigneSaisie type="action" libelle="Ajouter une tâche récurrente" onClick={() => navigate('/reglages/recurrence', { direction: 'forward' })} />
        </Carte>
      </Bloc>

      <Bloc titre="Raccourci Siri">
        <Carte sx={{ gap: space[12] }}>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>
            Un Raccourci « Ajouter une tâche » envoie le texte dicté à cette adresse, en POST, avec le jeton
            dans l&apos;en-tête x-taches-token et le corps {'{"action":"ajouter","title":"…"}'}.
          </Texte>
          <Code>{URL_FONCTION}</Code>
          <Bouton variante="chip" pleineLargeur onClick={() => copier(URL_FONCTION, "L'adresse")}>Copier l&apos;adresse</Bouton>
          {jeton ? (
            <>
              <Texte variant="corps-fort">Ton jeton, affiché une seule fois</Texte>
              <Code>{jeton}</Code>
              <Bouton pleineLargeur onClick={() => copier(jeton, 'Le jeton')}>Copier le jeton</Bouton>
            </>
          ) : (
            <Bouton pleineLargeur onClick={() => setFeuille({ type: 'jeton' })}>Créer un jeton</Bouton>
          )}
        </Carte>
      </Bloc>

      <FeuilleFlottante
        ouverte={feuille?.type === 'recurrence'}
        onFermer={() => setFeuille(null)}
        titre={feuille?.r ? `« ${feuille.r.title} » ne sera plus créée. Les tâches déjà créées restent.` : ''}
        lignes={[{ libelle: 'Arrêter la récurrence', onClick: () => arreter(feuille.r) }]}
        fermerLibelle="Annuler"
      />
      <FeuilleFlottante
        ouverte={feuille?.type === 'jeton'}
        onFermer={() => setFeuille(null)}
        titre="Un nouveau jeton remplace l'ancien : un Raccourci déjà réglé devra le reprendre."
        lignes={[{ libelle: 'Créer un jeton', onClick: creerJeton }]}
        fermerLibelle="Annuler"
      />
      <GardeChangements actif={change} />
    </Page>
    </>
  )
}

export default ReglagesPage
