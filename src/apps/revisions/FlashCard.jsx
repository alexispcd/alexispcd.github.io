import { labelOf } from './labels'
import Boite from '../../ui/Boite'
import Pastille from '../../ui/Pastille'
import Texte from '../../ui/Texte'
import { border, radius, space } from '../../styles/tokens'

// Carte de révision. Recto seul, puis verso après appui n'importe où sur la carte
// (ou « Voir la réponse » dans la barre du bas). Thème, type et angle restent en tête
// dans les deux états ; l'angle, axe le plus utile à l'oral, en pastille pleine.
// Le verso peut dépasser 900 caractères : il défile dans la carte, pour que les
// boutons de réponse ne bougent jamais.
const FlashCard = ({ card, revealed, onReveal }) => (
  <Boite
    onClick={revealed ? undefined : onReveal}
    sx={{
      bgcolor: 'surface',
      borderRadius: radius.card,
      flex: '1 1 0',
      minHeight: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: space[16],
      p: space[16],
      overflow: 'hidden',
      cursor: revealed ? 'default' : 'pointer',
    }}
  >
    <Boite sx={{ flex: 'none', display: 'flex', flexWrap: 'wrap', gap: space[8] }}>
      <Pastille variante="contour">{card.theme}</Pastille>
      <Pastille variante="contour">{labelOf(card.type)}</Pastille>
      <Pastille>{labelOf(card.angle)}</Pastille>
    </Boite>

    {revealed ? (
      <>
        <Texte variant="corps-fort" sx={{ flex: 'none' }}>{card.recto}</Texte>
        {/* Contenu statique du repo, jamais de saisie : HTML limité à <br>, <b> et <i>. */}
        <Boite
          sx={{
            flex: '1 1 0',
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            pt: space[16],
            borderTop: `${border.filet} solid`,
            borderColor: 'line',
            fontSize: '15px',
            lineHeight: 1.7,
            '& b': { fontWeight: 700 },
            '& i': { color: 'muted', fontStyle: 'italic' },
          }}
          dangerouslySetInnerHTML={{ __html: card.verso }}
        />
      </>
    ) : (
      <Boite sx={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: space[16] }}>
        <Texte variant="titre-section">{card.recto}</Texte>
        <Texte variant="legende" sx={{ color: 'muted' }}>Touche la carte pour voir la réponse</Texte>
      </Boite>
    )}
  </Boite>
)

export default FlashCard
