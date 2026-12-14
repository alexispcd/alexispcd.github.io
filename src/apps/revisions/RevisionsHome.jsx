import { useMemo, useState } from 'react'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import { HAUT_BARRE } from '../../components/AppHeader'
import CarteSysteme from '../../components/CarteSysteme'
import { cards } from './data'
import { EMPTY_FILTERS, addDays, buildSession, matchesFilters, todayKey } from './leitner'
import FeuilleFiltres from './FeuilleFiltres'
import { nombreFiltres } from './filtres'
import StatsPanel from './StatsPanel'
import useProgress from './useProgress'
import BarreAttente from '../../ui/BarreAttente'
import BarreBas from '../../ui/BarreBas'
import Boite from '../../ui/Boite'
import Bouton from '../../ui/Bouton'
import Carte from '../../ui/Carte'
import Page from '../../ui/Page'
import Texte from '../../ui/Texte'
import { useFinAttente } from '../../ui/useFinAttente'
import { DUREES } from '../../lib/durees'
import { border, space } from '../../styles/tokens'

const filet = { borderTop: `${border.filet} solid`, borderColor: 'line' }

/** Titre d'un groupe de la page, en étiquette muted (comme la page de ressenti). */
const Etiquette = ({ children }) => (
  <Texte variant="etiquette" component="h2" sx={{ color: 'muted', px: space[4], mb: `-${space[4]}` }}>{children}</Texte>
)

// Ligne « libellé, nombre » d'une carte de comptes.
const LigneCompte = ({ libelle, valeur, premiere }) => (
  <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[12], minHeight: '44px', ...(premiere ? {} : filet) }}>
    <Texte variant="corps" sx={{ flex: '1 1 0', minWidth: 0 }}>{libelle}</Texte>
    <Texte variant="corps-fort" sx={{ fontVariantNumeric: 'tabular-nums' }}>{valeur}</Texte>
  </Boite>
)

const RevisionsHome = () => {
  const navigate = useAppNavigate()
  const { rows, loading, error, reload } = useProgress()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [filtresOuverts, setFiltresOuverts] = useState(false)
  const attente = useFinAttente(loading)

  // Aperçu de la session du jour : mêmes règles que la session réelle, donc le
  // chiffre annoncé applique déjà le plafond de cartes nouvelles.
  const preview = useMemo(
    () => buildSession(cards, rows, { filters }),
    [rows, filters],
  )

  // Échéances à venir, pour l'écran « tout est à jour ».
  const upcoming = useMemo(() => {
    const today = todayKey()
    const inThreeDays = addDays(today, 3)
    const pool = cards.filter((card) => matchesFilters(card, filters))
    let tomorrow = 0
    let soon = 0
    let unseen = 0
    for (const card of pool) {
      const row = rows[card.id]
      if (!row) unseen += 1
      else if (row.due_on === addDays(today, 1)) tomorrow += 1
      else if (row.due_on > today && row.due_on <= inThreeDays) soon += 1
    }
    return { tomorrow, soon, unseen }
  }, [rows, filters])

  const total = preview.queue.length
  const minutes = Math.max(1, Math.round(total * 0.65))

  // Répartition par thème des cartes retenues pour aujourd'hui.
  const byTheme = useMemo(() => {
    const counts = new Map()
    for (const card of preview.queue) {
      counts.set(card.theme, (counts.get(card.theme) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [preview])

  const start = () => navigate('/revisions/session', { direction: 'forward', state: { filters } })

  // Aucun jeu de cartes dans le bundle.
  if (cards.length === 0) {
    return (
      <Page>
        <Carte sx={{ gap: space[4] }}>
          <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>Aucune carte</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>Aucun jeu de cartes n&apos;est encore présent dans l&apos;application.</Texte>
        </Carte>
      </Page>
    )
  }

  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Boite>
    )
  }

  if (error) {
    return (
      <Page>
        <CarteSysteme
          titre="Impossible de charger tes révisions"
          phrase="Ta progression n'a pas pu être chargée."
          bouton="Réessayer"
          onClick={reload}
        />
      </Page>
    )
  }

  const nFiltres = nombreFiltres(filters)
  const barre = (
    <BarreBas phrase={total === 0 ? 'Aucune carte à réviser.' : undefined}>
      <Bouton variante="chip" onClick={() => setFiltresOuverts(true)} sx={{ flex: '1 1 0' }}>
        {nFiltres > 0 ? `Filtres (${nFiltres})` : 'Filtres'}
      </Bouton>
      <Bouton variante="ink" disabled={total === 0} raisonDansBarre onClick={start} sx={{ flex: '2 1 0' }}>
        Démarrer
      </Bouton>
    </BarreBas>
  )

  return (
    <Page gap={space[24]} bas={barre}>
      {total === 0 ? (
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12] }}>
          <Carte sx={{ gap: space[4] }}>
            <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>Tout est à jour</Texte>
            <Texte variant="secondaire" sx={{ color: 'muted' }}>Aucune carte n&apos;est à réviser aujourd&apos;hui.</Texte>
          </Carte>
          <Carte sx={{ py: space[4] }}>
            <LigneCompte premiere libelle="Demain" valeur={upcoming.tomorrow} />
            <LigneCompte libelle="Dans 3 jours" valeur={upcoming.soon} />
            <LigneCompte libelle="Jamais vues" valeur={upcoming.unseen} />
          </Carte>
        </Boite>
      ) : (
        <>
          {/* Compteur du jour : exactement ce que la session contiendra. */}
          <Carte sx={{ gap: space[12] }}>
            <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4] }}>
              <Texte variant="chiffre-widget">{total}</Texte>
              <Texte variant="corps-fort">carte{total > 1 ? 's' : ''} à réviser aujourd&apos;hui</Texte>
              <Texte variant="secondaire" sx={{ color: 'muted' }}>Environ {minutes} minute{minutes > 1 ? 's' : ''}</Texte>
            </Boite>
            <Boite sx={{ display: 'flex', gap: space[12], pt: space[12], ...filet }}>
              {[['Rappels', preview.due.length], ['Nouvelles', preview.fresh.length]].map(([libelle, valeur]) => (
                <Boite key={libelle} sx={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', gap: space[2] }}>
                  <Texte variant="etiquette" sx={{ color: 'muted' }}>{libelle}</Texte>
                  <Texte variant="chiffre">{valeur}</Texte>
                </Boite>
              ))}
            </Boite>
          </Carte>

          <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12] }}>
            <Etiquette>Par thème</Etiquette>
            <Carte sx={{ py: space[4] }}>
              {byTheme.map(([theme, count], index) => (
                <LigneCompte key={theme} premiere={index === 0} libelle={theme} valeur={count} />
              ))}
            </Carte>
          </Boite>
        </>
      )}

      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12] }}>
        <Etiquette>Répartition</Etiquette>
        <StatsPanel cards={cards} rows={rows} />
      </Boite>

      <FeuilleFiltres
        ouverte={filtresOuverts}
        onFermer={() => setFiltresOuverts(false)}
        filters={filters}
        onChange={setFilters}
        total={total}
      />
    </Page>
  )
}

export default RevisionsHome
