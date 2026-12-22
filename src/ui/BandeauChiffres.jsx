import { radius, space, textStyles } from '../styles/tokens'
import { useValeurAnimee } from './useValeurAnimee'
import Boite from './Boite'
import Texte from './Texte'

// Valeur d'un plan passé : 17 px, graisse 700, tabulaire.
const VALEUR_PETITE = { fontSize: textStyles['titre-barre'].fontSize, lineHeight: textStyles['titre-barre'].lineHeight, fontWeight: 700 }

/**
 * Cellule du bandeau. `nombre` (avec `formater`) : chiffre qui défile en 400 ms
 * depuis la valeur d'avant (useValeurAnimee), valeur finale exacte.
 */
const Cellule = ({ etiquette, valeur, nombre, formater = String, sous, petite }) => {
  const anime = useValeurAnimee(nombre ?? 0)
  return (
    <Boite sx={{ bgcolor: 'surface', py: space[12], px: space[14], display: 'flex', flexDirection: 'column', gap: space[4], minWidth: 0 }}>
      <Texte variant="etiquette" noWrap sx={{ display: 'block', color: 'muted' }}>
        {etiquette}
      </Texte>
      <Texte variant="chiffre" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', ...(petite ? VALEUR_PETITE : {}) }}>
        {nombre != null ? formater(anime) : valeur}
      </Texte>
      {sous && (
        <Texte variant="secondaire" sx={{ color: 'muted', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
          {sous}
        </Texte>
      )}
    </Boite>
  )
}

/**
 * BandeauChiffres : trois chiffres côte à côte sous leur étiquette, en tête du
 * dashboard Training. Grille `auto auto minmax(0,1fr)` : les deux premières colonnes
 * à la largeur de leur contenu, la troisième prend le reste ; filets de 1 px (`line`).
 * - cellules : [{ etiquette, valeur | nombre + formater, sous }], trois au plus.
 * - petite : valeurs en 17 px, graisse 700 (plan passé).
 */
const BandeauChiffres = ({ cellules, petite = false, sx }) => (
  <Boite sx={{
    display: 'grid', gridTemplateColumns: 'auto auto minmax(0, 1fr)', gap: '1px',
    bgcolor: 'line', borderRadius: radius.card, overflow: 'hidden', flexShrink: 0,
    ...sx,
  }}>
    {cellules.slice(0, 3).map((c, i) => (
      <Cellule key={i} {...c} petite={petite} />
    ))}
  </Boite>
)

export default BandeauChiffres
