import { useState, useEffect } from 'react'
import { useParams, useLocation } from 'react-router-dom'
import FicheView from './FicheView'
import supabase from '../../lib/supabase'
import { modifierArticle } from '../../lib/rss'
import { estIntrouvable, texteErreur } from '../../lib/reseau'
import PageEchecChargement from '../../components/PageEchecChargement'
import { HAUT_BARRE } from '../../components/AppHeader'
import BarreAttente from '../../ui/BarreAttente'
import Boite from '../../ui/Boite'
import Bouton from '../../ui/Bouton'
import BoutonIcone from '../../ui/BoutonIcone'
import Carte from '../../ui/Carte'
import Page from '../../ui/Page'
import Pastille from '../../ui/Pastille'
import Texte from '../../ui/Texte'
import { Etincelles, Etoile, LienExterne } from '../../ui/Icones'
import { useMessage } from '../../ui/useMessage'
import { useFinAttente } from '../../ui/useFinAttente'
import { DUREES } from '../../lib/durees'
import { space } from '../../styles/tokens'

const formatDate = (iso) => {
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

const ArticleDetail = () => {
  const { articleId } = useParams()
  const { state } = useLocation()
  const { afficher } = useMessage()

  const [article, setArticle] = useState(state?.article ?? null)
  const [loading, setLoading] = useState(!state?.article)
  const [echec, setEchec] = useState(false)
  const [essai, setEssai] = useState(0)
  const [summarizing, setSummarizing] = useState(false)
  const attente = useFinAttente(loading)
  const attenteResume = useFinAttente(summarizing)
  const [summarizeError, setSummarizeError] = useState(null)

  // Fallback fetch if no route state (direct link / refresh)
  useEffect(() => {
    if (state?.article) return
    supabase
      .from('watch_items')
      .select('*')
      .eq('id', articleId)
      .single()
      .then(({ data, error }) => {
        if (!error) setArticle(data)
        else if (!estIntrouvable(error)) {
          console.error('watch_items error:', error)
          setEchec(true)
        }
        setLoading(false)
      })
  }, [articleId, essai]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggleFavorite = async () => {
    const newVal = !article.is_favorite
    setArticle(prev => ({ ...prev, is_favorite: newVal }))
    try {
      await modifierArticle(article.id, { is_favorite: newVal })
    } catch (err) {
      setArticle(prev => ({ ...prev, is_favorite: !newVal }))
      afficher(texteErreur(err, "Le favori n'a pas pu être enregistré. Réessaie."))
    }
  }

  const handleUpdateNote = (note) => modifierArticle(article.id, { note })

  const handleSetSummary = ({ summary, key_points, tags }) => {
    setArticle(prev => ({
      ...prev,
      summary,
      key_points,
      tags: [...new Set([...(prev.tags ?? []), ...tags])],
    }))
  }

  const handleSummarize = async () => {
    setSummarizing(true)
    setSummarizeError(null)
    try {
      const { data, error } = await supabase.functions.invoke('summarize-article', {
        body: { articleId: article.id, url: article.url, title: article.title },
      })
      if (error) throw error
      handleSetSummary({
        summary: data.summary,
        key_points: data.keyPoints,
        tags: data.suggestedTags,
      })
    } catch (err) {
      console.error('Summarize error:', err)
      setSummarizeError('La fiche n\'a pas pu être générée. Réessaie.')
    } finally {
      setSummarizing(false)
    }
  }

  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Boite>
    )
  }

  if (echec) {
    return (
      <PageEchecChargement
        titre="Impossible de charger l'article"
        onReessayer={() => { setEchec(false); setLoading(true); setEssai((n) => n + 1) }}
      />
    )
  }

  if (!article) {
    return (
      <Page>
        <Carte sx={{ gap: space[4] }}>
          <Texte variant="titre-barre" sx={{ fontWeight: 700 }}>Article introuvable</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>Cet article n&apos;existe plus.</Texte>
        </Carte>
      </Page>
    )
  }

  return (
    <Page gap={space[12]}>
      {/* En-tête : source, date, titre, thèmes, favori et lien. */}
      <Carte sx={{ gap: space[12] }}>
        <Boite sx={{ display: 'flex', alignItems: 'flex-start', gap: space[12] }}>
          <Boite sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: space[4] }}>
            <Texte variant="legende" sx={{ color: 'muted' }}>{article.source} · {formatDate(article.published_at)}</Texte>
            <Texte variant="titre-section" component="h2">{article.title}</Texte>
          </Boite>
          <BoutonIcone
            label={article.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            aria-pressed={Boolean(article.is_favorite)}
            onClick={handleToggleFavorite}
            sx={{ flexShrink: 0, mt: `-${space[8]}`, mr: `-${space[8]}` }}
          >
            <Etoile pleine={article.is_favorite} taille={20} />
          </BoutonIcone>
        </Boite>
        {article.tags?.length > 0 && (
          <Boite sx={{ display: 'flex', flexWrap: 'wrap', gap: space[8] }}>
            {article.tags.map((tag) => <Pastille key={tag} variante="contour">{tag}</Pastille>)}
          </Boite>
        )}
        <Bouton variante="chip" pleineLargeur href={article.url} target="_blank" rel="noopener noreferrer" sx={{ gap: space[8] }}>
          Ouvrir l&apos;article
          <LienExterne taille={16} />
        </Bouton>
      </Carte>

      {article.summary ? (
        <FicheView article={article} onUpdateNote={handleUpdateNote} />
      ) : (
        <Carte sx={{ gap: space[12] }}>
          <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[8] }}>
            <Etincelles taille={20} />
            <Texte variant="corps-fort">Générer une fiche</Texte>
          </Boite>
          <Texte variant="secondaire" sx={{ color: 'muted' }}>
            Résumé, points clés et thèmes suggérés par Mistral.
          </Texte>
          {summarizeError && <Texte variant="secondaire">{summarizeError}</Texte>}
          {attenteResume.visible
            ? <BarreAttente place="barre" phrase="Résumé de l'article" duree={DUREES.resumeArticle} {...attenteResume} />
            : <Bouton variante="ink" pleineLargeur onClick={handleSummarize}>Résumer avec Mistral</Bouton>}
        </Carte>
      )}
    </Page>
  )
}

export default ArticleDetail
