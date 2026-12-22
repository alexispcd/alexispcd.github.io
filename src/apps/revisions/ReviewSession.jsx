import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import { revenir } from '../../lib/retour'
import { HAUT_BARRE } from '../../components/AppHeader'
import PageEchecChargement from '../../components/PageEchecChargement'
import { cards } from './data'
import { buildSession, grade } from './leitner'
import FlashCard from './FlashCard'
import useProgress from './useProgress'
import BarreAttente from '../../ui/BarreAttente'
import BarreBas from '../../ui/BarreBas'
import BarreProgression from '../../ui/BarreProgression'
import Boite from '../../ui/Boite'
import Bouton from '../../ui/Bouton'
import Carte from '../../ui/Carte'
import Page from '../../ui/Page'
import Texte from '../../ui/Texte'
import ZoneDefilement from '../../ui/ZoneDefilement'
import { useFinAttente } from '../../ui/useFinAttente'
import { DUREES } from '../../lib/durees'
import { border, space } from '../../styles/tokens'

const filet = { borderTop: `${border.filet} solid`, borderColor: 'line' }

// Colonne de la session : ne défile pas, la carte prend la hauteur qui reste.
const COLONNE = {
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  gap: space[12],
  px: space[16],
  pt: `calc(${HAUT_BARRE} + ${space[16]})`,
}

const ReviewSession = () => {
  const navigate = useAppNavigate()
  const location = useLocation()
  const filters = location.state?.filters ?? null

  const { rows, snapshot, loading, error, reload, save } = useProgress()

  const [phase, setPhase] = useState('main')
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [reinforce, setReinforce] = useState([])
  const [stats, setStats] = useState({ known: 0, unknown: 0 })
  const [minutes, setMinutes] = useState(1)
  const [writeError, setWriteError] = useState(null)
  const startedAt = useRef(null)

  useEffect(() => { startedAt.current = Date.now() }, [])

  // La file se compose a partir du snapshot fige au chargement, jamais des rows
  // vivants : les reponses de la session ne la recomposent donc pas.
  const queue = useMemo(
    () => (snapshot && filters ? buildSession(cards, snapshot, { filters }).queue : null),
    [snapshot, filters],
  )

  const attente = useFinAttente(loading || (queue === null && !error))

  const list = phase === 'second' ? reinforce : (queue ?? [])
  const current = list[index] ?? null

  const finish = () => {
    setPhase('done')
    setMinutes(Math.max(1, Math.round((Date.now() - (startedAt.current ?? Date.now())) / 60000)))
  }

  const answer = (known) => {
    if (!current) return

    // Deuxieme passage : renforcement pur, aucune ecriture, aucune boite touchee.
    if (phase === 'second') {
      if (index + 1 < reinforce.length) {
        setIndex(index + 1)
        setRevealed(false)
      } else {
        finish()
      }
      return
    }

    const next = grade(rows[current.id], known)
    save(current, next).catch(() => {
      setWriteError('Réseau perdu, les dernières réponses ne sont pas enregistrées.')
    })

    setStats((prev) => (known
      ? { ...prev, known: prev.known + 1 }
      : { ...prev, unknown: prev.unknown + 1 }))

    // Une carte ratee ne passe qu'une fois en renforcement, meme ratee de nouveau.
    const pending = known ? reinforce : [...reinforce, current]
    if (!known) setReinforce(pending)

    if (index + 1 < queue.length) {
      setIndex(index + 1)
      setRevealed(false)
    } else if (pending.length > 0) {
      setPhase('second')
      setIndex(0)
      setRevealed(false)
    } else {
      finish()
    }
  }

  // Rechargement de page : aucun state de navigation, donc aucun filtre.
  if (!filters) return <Navigate to="/revisions" replace />

  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Boite>
    )
  }

  const retour = (
    <BarreBas>
      <Bouton variante="ink" onClick={() => revenir(navigate, location, '/revisions')} sx={{ flex: '1 1 0' }}>
        Retour aux révisions
      </Bouton>
    </BarreBas>
  )

  if (error) return <PageEchecChargement titre="Impossible de charger tes révisions" onReessayer={reload} />

  if (writeError) {
    return (
      <Page bas={retour}>
        <Carte sx={{ gap: space[4] }}>
          <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>Session arrêtée</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>
            {`${writeError} Les réponses déjà enregistrées sont gardées, les autres cartes reviendront.`}
          </Texte>
        </Carte>
      </Page>
    )
  }

  if (phase === 'done' || !current) {
    const total = stats.known + stats.unknown
    return (
      <Page bas={retour}>
        <Carte sx={{ gap: space[12] }}>
          <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4] }}>
            <Texte variant="etiquette" sx={{ color: 'muted' }}>Session terminée</Texte>
            <Texte variant="chiffre-widget">
              {stats.known}
              <Boite component="span" sx={{ color: 'muted' }}>{` / ${total}`}</Boite>
            </Texte>
            <Texte variant="secondaire" sx={{ color: 'muted' }}>
              {stats.unknown > 0
                ? `${stats.unknown} carte${stats.unknown > 1 ? 's reviennent' : ' revient'} demain en boîte 1. Les ${stats.known} autres montent d'une boîte.`
                : 'Toutes les cartes montent d\'une boîte.'}
            </Texte>
          </Boite>
          <Boite>
            {[['Su', String(stats.known)], ['Pas su', String(stats.unknown)], ['Durée', `${minutes} min`]].map(([libelle, valeur]) => (
              <Boite key={libelle} sx={{ display: 'flex', alignItems: 'center', minHeight: '44px', ...filet }}>
                <Texte variant="corps" sx={{ flex: '1 1 0' }}>{libelle}</Texte>
                <Texte variant="corps-fort" sx={{ fontVariantNumeric: 'tabular-nums' }}>{valeur}</Texte>
              </Boite>
            ))}
          </Boite>
        </Carte>
      </Page>
    )
  }

  const second = phase === 'second'
  const total = second ? reinforce.length : queue.length

  return (
    <ZoneDefilement sx={COLONNE}>
      {/* Avancement, distinct entre file principale et deuxième passage. */}
      <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[12], flex: 'none' }}>
        <Texte variant="etiquette" sx={{ color: 'muted', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
          {second ? 'Deuxième passage · ' : ''}{index + 1} / {total}
        </Texte>
        <BarreProgression valeur={index + 1} max={total} label="Avancement de la session" sx={{ flex: '1 1 0' }} />
      </Boite>

      {/* Deuxième passage : dit hors de la carte, pour ne pas gêner la lecture du recto. */}
      {second && (
        <Carte sx={{ gap: space[2], flex: 'none' }}>
          <Texte variant="corps-fort">Renforcement, sans évaluation</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>
            Ces cartes ne changent pas de boîte et reviendront demain, quelle que soit ta réponse.
          </Texte>
        </Carte>
      )}

      <FlashCard card={current} revealed={revealed} onReveal={() => setRevealed(true)} />

      {/* Réponse seulement après le retournement, pour ne pas répondre à l'aveugle. */}
      <BarreBas>
        {revealed ? (
          <>
            <Bouton variante="chip" onClick={() => answer(false)} sx={{ flex: '1 1 0' }}>Pas su</Bouton>
            <Bouton variante="ink" onClick={() => answer(true)} sx={{ flex: '1 1 0' }}>Su</Bouton>
          </>
        ) : (
          <Bouton variante="ink" onClick={() => setRevealed(true)} sx={{ flex: '1 1 0' }}>Voir la réponse</Bouton>
        )}
      </BarreBas>
    </ZoneDefilement>
  )
}

export default ReviewSession
