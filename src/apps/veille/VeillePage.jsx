import { useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import ArticleCard from './ArticleCard'
import CarteSysteme from '../../components/CarteSysteme'
import { fetchRssFeeds, loadArticles, modifierArticle } from '../../lib/rss'
import { texteErreur } from '../../lib/reseau'
import supabase from '../../lib/supabase'
import { useAppCtx } from '../../lib/context'
import BarreAttente from '../../ui/BarreAttente'
import { useFinAttente } from '../../ui/useFinAttente'
import { DUREES } from '../../lib/durees'
import { useMessage } from '../../ui/useMessage'
import Boite from '../../ui/Boite'
import Bouton from '../../ui/Bouton'
import Carte from '../../ui/Carte'
import Page from '../../ui/Page'
import PastilleACocher from '../../ui/PastilleACocher'
import Texte from '../../ui/Texte'
import { space } from '../../styles/tokens'

const THEMES = [
  'Tous',
  'SI et environnement',
  'Cybersécurité',
  'Cloud et virtualisation',
  'Big Data',
  'Développement',
  'Mobilité',
  'Management et stratégie',
  'Blockchain',
  'Intelligence artificielle',
  'Optimisation du SI',
]

const PREF_KEY = 'veille_display_mode'
const SCROLL_KEY = 'veille:scrollTop'
const FILTER_KEY = 'veille:filter'
const UNREAD_KEY = 'veille:unreadOnly'

const VeillePage = () => {
  const navigate = useAppNavigate()
  const { setHeaderActions, user } = useAppCtx()
  const { afficher } = useMessage()

  const [articles, setArticles] = useState([])
  // Restaure filtre + toggle non-lus AVANT le premier rendu pour éviter le flash
  const [filter, setFilter] = useState(() => sessionStorage.getItem(FILTER_KEY) || 'Tous')
  const [unreadOnly, setUnreadOnly] = useState(() => sessionStorage.getItem(UNREAD_KEY) === 'true')
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [syncing, setSyncing] = useState(false)
  // Échec de la page 1 (carte à la place de la liste) et d'une page suivante (sous la liste).
  const [echec, setEchec] = useState(false)
  const [echecSuite, setEchecSuite] = useState(false)
  const [displayMode, setDisplayMode] = useState('list')
  // La liste s'affiche quand la barre a fini : les effets de scroll attendent `listeEnAttente`.
  const attente = useFinAttente(loading)
  const listeEnAttente = attente.visible
  const attenteSuite = useFinAttente(loadingMore)
  const attenteSync = useFinAttente(syncing)

  const scrollRef = useRef(null)
  const sentinelRef = useRef(null)
  const scrollSaveTimer = useRef(null)
  const didRestoreScroll = useRef(false)
  const pendingRestore = useRef(null) // scrollTop cible à restaurer (px) ou null

  // Refs miroir pour les closures stables (observer, chargement page suivante)
  const filterRef = useRef(filter)
  const unreadRef = useRef(unreadOnly)
  const hasMoreRef = useRef(hasMore)
  const articlesRef = useRef(articles)
  const loadingMoreRef = useRef(false)
  const lecture = useRef(0) // seule la dernière demande de page 1 compte

  useEffect(() => { filterRef.current = filter }, [filter])
  useEffect(() => { unreadRef.current = unreadOnly }, [unreadOnly])
  useEffect(() => { hasMoreRef.current = hasMore }, [hasMore])
  useEffect(() => { articlesRef.current = articles }, [articles])

  // Charge la page 1 (remplace le tableau) pour un couple (thème, non-lus) donné.
  const applyFirstPage = useCallback(async (theme, unread) => {
    const numero = ++lecture.current
    setLoading(true)
    setEchecSuite(false)
    try {
      const { articles: rows, hasMore: more } = await loadArticles({ theme, unreadOnly: unread, offset: 0 })
      if (numero !== lecture.current) return
      setEchec(false)
      articlesRef.current = rows
      setArticles(rows)
      hasMoreRef.current = more
      setHasMore(more)
    } catch (err) {
      console.error('loadArticles error:', err)
      if (numero === lecture.current) setEchec(true)
    } finally {
      if (numero === lecture.current) setLoading(false)
    }
  }, [])

  // Charge la page suivante (append). Guardé contre les appels concurrents et hasMore=false.
  const loadNextPage = useCallback(async () => {
    if (loadingMoreRef.current || !hasMoreRef.current) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    setEchecSuite(false)
    try {
      const offset = articlesRef.current.length
      const { articles: rows, hasMore: more } = await loadArticles({
        theme: filterRef.current,
        unreadOnly: unreadRef.current,
        offset,
      })
      const next = [...articlesRef.current, ...rows]
      articlesRef.current = next
      setArticles(next)
      hasMoreRef.current = more
      setHasMore(more)
    } catch (err) {
      console.error('loadArticles (page suivante) error:', err)
      setEchecSuite(true)
    } finally {
      loadingMoreRef.current = false
      setLoadingMore(false)
    }
  }, [])

  const sync = useCallback(async () => {
    setSyncing(true)
    try {
      await fetchRssFeeds()
    } catch (err) {
      afficher(texteErreur(err, "La synchronisation n'a pas abouti. Réessaie."))
    }
    // Recharge page 1 avec les filtres actifs, remonte en haut
    didRestoreScroll.current = true
    pendingRestore.current = null
    if (scrollRef.current) scrollRef.current.scrollTop = 0
    sessionStorage.setItem(SCROLL_KEY, '0')
    await applyFirstPage(filterRef.current, unreadRef.current)
    setSyncing(false)
  }, [applyFirstPage, afficher])

  const userId = user?.id
  const toggleDisplayMode = useCallback(async () => {
    const next = displayMode === 'list' ? 'mosaic' : 'list'
    setDisplayMode(next)
    if (userId) {
      try {
        await supabase.from('user_preferences').upsert({
          user_id: userId,
          key: PREF_KEY,
          value: next,
        })
      } catch (err) {
        console.error('user_preferences upsert error:', err)
      }
    }
  }, [displayMode, userId])

  const toggleUnread = useCallback(() => {
    const next = !unreadRef.current
    setUnreadOnly(next)
    unreadRef.current = next
    sessionStorage.setItem(UNREAD_KEY, String(next))
    // Action utilisateur : pas de restauration, on remonte en haut
    didRestoreScroll.current = true
    pendingRestore.current = null
    if (scrollRef.current) scrollRef.current.scrollTop = 0
    sessionStorage.setItem(SCROLL_KEY, '0')
    applyFirstPage(filterRef.current, next)
  }, [applyFirstPage])

  // Fetch saved display mode on mount
  useEffect(() => {
    if (!user?.id) return
    supabase
      .from('user_preferences')
      .select('value')
      .eq('user_id', user.id)
      .eq('key', PREF_KEY)
      .single()
      .then(({ data }) => {
        if (data?.value === 'list' || data?.value === 'mosaic') {
          setDisplayMode(data.value)
        }
      })
  }, [user?.id])

  // Montage : mémorise le scroll à restaurer puis charge la page 1
  useEffect(() => {
    const saved = parseInt(sessionStorage.getItem(SCROLL_KEY) || '0', 10) || 0
    pendingRestore.current = saved > 0 ? saved : null
    // Même chargement que applyFirstPage, sans le setLoading(true) initial (loading
    // vaut déjà true au montage) et avec les setState dans les callbacks de promesse.
    const numero = ++lecture.current
    loadArticles({ theme: filter, unreadOnly, offset: 0 })
      .then(({ articles: rows, hasMore: more }) => {
        if (numero !== lecture.current) return
        articlesRef.current = rows
        setArticles(rows)
        hasMoreRef.current = more
        setHasMore(more)
      })
      .catch((err) => {
        console.error('loadArticles error:', err)
        if (numero === lecture.current) setEchec(true)
      })
      .finally(() => { if (numero === lecture.current) setLoading(false) })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Enregistre les actions du pill centre
  useEffect(() => {
    setHeaderActions([
      {
        label: 'Synchroniser',
        onClick: sync,
        disabled: syncing || loading,
      },
      {
        label: unreadOnly ? 'Tous les articles' : 'Non lus uniquement',
        onClick: toggleUnread,
      },
      {
        label: displayMode === 'mosaic' ? 'Vue liste' : 'Vue mosaïque',
        onClick: toggleDisplayMode,
      },
    ])
    return () => setHeaderActions([])
  }, [syncing, loading, unreadOnly, displayMode, sync, toggleUnread, toggleDisplayMode, setHeaderActions])

  // Sauvegarde throttlée du scroll pour le restaurer au retour depuis un article
  const handleScroll = useCallback(() => {
    if (scrollSaveTimer.current) return
    scrollSaveTimer.current = setTimeout(() => {
      scrollSaveTimer.current = null
      if (scrollRef.current) {
        sessionStorage.setItem(SCROLL_KEY, String(scrollRef.current.scrollTop))
      }
    }, 150)
  }, [])

  // Zone qui défile de Page, gardée pour le défilement sans fin et la position.
  const brancherZone = useCallback((el) => { scrollRef.current = el }, [])

  // Position de défilement notée pendant le défilement (zone de Page).
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return undefined
    el.addEventListener('scroll', handleScroll, { passive: true })
    return () => el.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  // Restauration du scroll : charge autant de pages que nécessaire pour couvrir
  // la position sauvegardée, puis applique le scrollTop (une seule fois).
  useLayoutEffect(() => {
    if (listeEnAttente || didRestoreScroll.current) return
    const el = scrollRef.current
    if (!el) return
    const target = pendingRestore.current
    if (!target) {
      didRestoreScroll.current = true
      return
    }
    if (el.scrollHeight >= target + el.clientHeight || !hasMoreRef.current) {
      el.scrollTop = target
      didRestoreScroll.current = true
      return
    }
    // Pas encore assez de contenu chargé : charge la page suivante puis on réévalue
    loadNextPage()
  }, [listeEnAttente, articles, hasMore, loadNextPage])

  // Scroll infini : charge la page suivante quand le sentinel approche du bas
  useEffect(() => {
    const el = sentinelRef.current
    const root = scrollRef.current
    if (!el || !root) return
    const obs = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadNextPage() },
      { root, rootMargin: '400px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [listeEnAttente, hasMore, loadNextPage])

  // Changement de filtre thème par l'utilisateur
  const handleFilterChange = (theme) => {
    setFilter(theme)
    filterRef.current = theme
    sessionStorage.setItem(FILTER_KEY, theme)
    didRestoreScroll.current = true
    pendingRestore.current = null
    if (scrollRef.current) scrollRef.current.scrollTop = 0
    sessionStorage.setItem(SCROLL_KEY, '0')
    applyFirstPage(theme, unreadRef.current)
  }

  const handleSelect = (article) => {
    if (!article.is_read) {
      // Sans message en cas d'échec : l'article reste simplement non lu.
      modifierArticle(article.id, { is_read: true, read_at: new Date().toISOString() })
        .catch((err) => console.error('watch_items (lu) error:', err))
    }
    navigate(`/veille/article/${article.id}`, { state: { article: { ...article, is_read: true } } })
  }

  const handleToggleFavorite = async (id, e) => {
    e?.stopPropagation()
    const article = articlesRef.current.find(a => a.id === id)
    if (!article) return
    const newVal = !article.is_favorite
    const poser = (favori) => setArticles(prev => prev.map(a => a.id === id ? { ...a, is_favorite: favori } : a))
    poser(newVal)
    try {
      await modifierArticle(id, { is_favorite: newVal })
    } catch (err) {
      poser(!newVal)
      afficher(texteErreur(err, "Le favori n'a pas pu être enregistré. Réessaie."))
    }
  }

  return (
    <Page refZone={brancherZone}>
      {/* Synchronisation en cours, en tête de page */}
      {attenteSync.visible && (
        <BarreAttente place="section" duree={DUREES.chargementPage} {...attenteSync} />
      )}

      {/* Thèmes : une rangée qui défile de côté, jusqu'aux bords de l'écran. */}
      <Boite
        role="group"
        aria-label="Thème"
        sx={{
          display: 'flex', gap: space[8], overflowX: 'auto', flexShrink: 0,
          mx: `-${space[16]}`, px: space[16],
          scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        {THEMES.map((theme) => (
          <PastilleACocher key={theme} choisie={filter === theme} onClick={() => handleFilterChange(theme)} sx={{ flexShrink: 0 }}>
            {theme}
          </PastilleACocher>
        ))}
      </Boite>

      {listeEnAttente ? (
        <BarreAttente place="section" duree={DUREES.chargementPage} {...attente} />
      ) : echec ? (
        <CarteSysteme
          titre="Impossible de charger les articles"
          phrase="Les données n'ont pas pu être chargées."
          bouton="Réessayer"
          onClick={() => applyFirstPage(filter, unreadOnly)}
        />
      ) : articles.length === 0 ? (
        <Carte>
          <Texte variant="secondaire" sx={{ color: 'muted', textAlign: 'center' }}>
            {unreadOnly ? 'Aucun article non lu.' : 'Aucun article pour ce thème.'}
          </Texte>
        </Carte>
      ) : (
        <>
          <Boite sx={{ display: 'grid', gridTemplateColumns: displayMode === 'mosaic' ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: space[12] }}>
            {articles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                onClick={() => handleSelect(article)}
                onToggleFavorite={(e) => handleToggleFavorite(article.id, e)}
              />
            ))}
          </Boite>

          {/* Repère du défilement sans fin et attente de la page suivante */}
          {hasMore && (
            <Boite ref={sentinelRef} sx={{ minHeight: '32px', display: 'flex', alignItems: 'center' }}>
              {attenteSuite.visible && (
                <BarreAttente place="section" duree={DUREES.chargementPage} {...attenteSuite} sx={{ width: '100%' }} />
              )}
              {echecSuite && !attenteSuite.visible && (
                <Boite sx={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space[8] }}>
                  <Texte variant="secondaire" sx={{ color: 'muted' }}>La suite n&apos;a pas pu être chargée.</Texte>
                  <Bouton variante="chip" onClick={loadNextPage}>Réessayer</Bouton>
                </Boite>
              )}
            </Boite>
          )}
        </>
      )}
    </Page>
  )
}

export default VeillePage
