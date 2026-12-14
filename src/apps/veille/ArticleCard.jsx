import Appuyable from '../../ui/Appuyable'
import Boite from '../../ui/Boite'
import BoutonIcone from '../../ui/BoutonIcone'
import Pastille from '../../ui/Pastille'
import Texte from '../../ui/Texte'
import { Etoile } from '../../ui/Icones'
import { focusContour } from '../../ui/appui'
import { radius, space } from '../../styles/tokens'

const formatDate = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

// Carte d'un article : toute la carte ouvre l'article, l'étoile (posée par-dessus,
// jamais dans le bouton de la carte) le met en favori. Lu : titre normal en muted.
const ArticleCard = ({ article, onClick, onToggleFavorite }) => (
  <Boite sx={{ position: 'relative' }}>
    <Appuyable
      onClick={onClick}
      sx={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: space[8],
        textAlign: 'left',
        bgcolor: 'surface',
        borderRadius: radius.card,
        p: space[16],
        pr: '52px',
        ...focusContour,
      }}
    >
      <Boite component="span" sx={{ display: 'flex', alignItems: 'flex-start', gap: space[8] }}>
        {!article.is_read && (
          <Boite component="span" aria-label="Non lu" sx={{ width: '8px', height: '8px', borderRadius: radius.pill, flexShrink: 0, mt: '7px', bgcolor: 'ink' }} />
        )}
        <Texte
          variant={article.is_read ? 'corps' : 'corps-fort'}
          component="span"
          sx={{
            color: article.is_read ? 'muted' : 'ink',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {article.title}
        </Texte>
      </Boite>
      <Texte variant="legende" component="span" sx={{ color: 'muted' }}>
        {article.source} · {formatDate(article.published_at)}
      </Texte>
      {article.tags.length > 0 && (
        <Boite component="span" sx={{ display: 'flex', flexWrap: 'wrap', gap: space[4] }}>
          {article.tags.map((tag) => <Pastille key={tag} variante="contour">{tag}</Pastille>)}
        </Boite>
      )}
    </Appuyable>
    <BoutonIcone
      label={article.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      aria-pressed={Boolean(article.is_favorite)}
      onClick={onToggleFavorite}
      sx={{ position: 'absolute', top: space[4], right: space[4], color: article.is_favorite ? 'ink' : 'muted' }}
    >
      <Etoile pleine={article.is_favorite} taille={20} />
    </BoutonIcone>
  </Boite>
)

export default ArticleCard
