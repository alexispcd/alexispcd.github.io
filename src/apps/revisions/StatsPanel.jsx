import { MAX_BOX, boxOf } from './leitner'
import Boite from '../../ui/Boite'
import Carte from '../../ui/Carte'
import Texte from '../../ui/Texte'
import { radius, space } from '../../styles/tokens'

// Opacité croissante de la boîte 1 à la boîte 5 : une seule teinte (ink), la
// progression se lit à la densité.
const BOX_OPACITY = [0.3, 0.48, 0.66, 0.84, 1]

// Répartition des cartes dans les 5 boîtes, par thème. Calcul client à partir
// des données déjà chargées, aucune requête de plus. Une carte jamais vue compte
// en boîte 1, comme dans le moteur.
const StatsPanel = ({ cards, rows }) => {
  const byTheme = new Map()
  for (const card of cards) {
    if (!byTheme.has(card.themeId)) {
      byTheme.set(card.themeId, { theme: card.theme, total: 0, boxes: Array(MAX_BOX).fill(0) })
    }
    const entry = byTheme.get(card.themeId)
    entry.total += 1
    entry.boxes[boxOf(rows[card.id]) - 1] += 1
  }

  return (
    <Carte sx={{ gap: space[16] }}>
      {[...byTheme.values()].map((entry) => (
        <Boite key={entry.theme} sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
          <Boite sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: space[12] }}>
            <Texte variant="corps" sx={{ minWidth: 0 }}>{entry.theme}</Texte>
            <Texte variant="legende" sx={{ color: 'muted', flexShrink: 0 }}>
              {entry.total} carte{entry.total > 1 ? 's' : ''}
            </Texte>
          </Boite>
          <Boite sx={{ display: 'flex', height: '8px', borderRadius: radius.pill, overflow: 'hidden', bgcolor: 'track' }}>
            {entry.boxes.map((count, box) => (
              count > 0 && (
                <Boite key={box} sx={{ width: `${(count / entry.total) * 100}%`, bgcolor: 'ink', opacity: BOX_OPACITY[box] }} />
              )
            ))}
          </Boite>
        </Boite>
      ))}
      <Boite sx={{ display: 'flex', flexWrap: 'wrap', gap: space[12] }}>
        {BOX_OPACITY.map((opacity, box) => (
          <Boite key={box} sx={{ display: 'flex', alignItems: 'center', gap: space[4] }}>
            <Boite sx={{ width: '8px', height: '8px', borderRadius: radius.segment, bgcolor: 'ink', opacity }} />
            <Texte variant="legende" sx={{ color: 'muted' }}>{`Boîte ${box + 1}`}</Texte>
          </Boite>
        ))}
      </Boite>
    </Carte>
  )
}

export default StatsPanel
