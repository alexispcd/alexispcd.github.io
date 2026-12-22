import { useState } from 'react'
import { radius, space, border } from '../../../styles/tokens'
import { focusContour } from '../../../ui/appui'
import Carte from '../../../ui/Carte'
import ControleSegmente from '../../../ui/ControleSegmente'
import { GRAPHE, etapesGraphe, etapesKm, graphe, ligneKm, zoneSeance } from './vueSeance'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

// Fond du km touché : une sélection, pas un appui. Garde 6 % et ne suit pas calque-ligne.
const OPACITE_KM = 0.06

const TEXTE_AXE = {
  fill: 'var(--muted)',
  fontSize: '11px',
  fontFamily: 'inherit',
  fontVariantNumeric: 'tabular-nums',
}

const VUES = [{ valeur: 'etape', libelle: 'Par étape' }, { valeur: 'km', libelle: 'Par km' }]

/**
 * Carte « Allure » de la page séance : graphe d'allure par étape, ou par km pour une
 * séance faite avec km_laps. Bande et trait cible par étape (couleur de l'intensité
 * pour l'effort, track et muted pour l'échauffement et le retour au calme), réalisé
 * en trait ink de 2 px. Toucher : rien par étape ; par km, chaque km a sa zone sur
 * toute la hauteur et sa ligne sous le graphe, et les flèches du clavier passent de l'un à l'autre. Rien à tracer : pas de carte.
 */
const PaceChart = ({ session }) => {
  const [vue, setVue] = useState('etape')
  const [sel, setSel] = useState(null)

  const kmDispo = session.status === 'done' && (session.km_laps?.length ?? 0) > 0
  const parKm = kmDispo && vue === 'km'
  const etapes = parKm ? etapesKm(session) : etapesGraphe(session)
  const g = graphe(etapes)
  if (g.vide) return null

  const zone = zoneSeance(session.type)
  const aEffort = g.bandes.some((b) => b.genre === 'effort')
  const changerVue = (v) => {
    if (v === vue) return
    setSel(null)
    setVue(v)
  }

  // Par km, les flèches passent d'un km à l'autre (lecteur d'écran : glisser vers le haut ou le bas).
  const auClavier = (e) => {
    const dernier = etapes.length - 1
    const cible = {
      ArrowRight: sel == null ? 0 : sel + 1,
      ArrowUp: sel == null ? 0 : sel + 1,
      ArrowLeft: sel == null ? 0 : sel - 1,
      ArrowDown: sel == null ? 0 : sel - 1,
      Home: 0,
      End: dernier,
    }[e.key]
    if (cible == null) return
    e.preventDefault()
    setSel(Math.max(0, Math.min(dernier, cible)))
  }

  return (
    <Carte sx={{ gap: space[12] }}>
      <Boite sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: space[8], minHeight: '52px' }}>
        <Texte variant="etiquette" component="h2" sx={{ color: 'muted' }}>Allure</Texte>
        {kmDispo && (
          <ControleSegmente
            options={VUES}
            valeur={vue}
            onChange={changerVue}
            label="Affichage du graphe"
            sx={{ width: '200px', flexShrink: 0 }}
          />
        )}
      </Boite>

      <Boite
        component="svg"
        viewBox={`0 0 ${GRAPHE.largeur} ${GRAPHE.hauteur}`}
        {...(parKm ? {
          role: 'slider',
          tabIndex: 0,
          'aria-label': "Graphe d'allure par km",
          'aria-valuemin': 1,
          'aria-valuemax': etapes.length,
          'aria-valuenow': (sel ?? 0) + 1,
          'aria-valuetext': sel == null ? 'Aucun km choisi' : ligneKm(etapes[sel], sel),
          onKeyDown: auClavier,
        } : { role: 'img', 'aria-label': "Graphe d'allure de la séance" })}
        sx={{ display: 'block', width: '100%', height: 'auto', overflow: 'visible', borderRadius: radius.small, ...focusContour }}
      >
        {g.grille.map((l) => (
          <g key={l.libelle}>
            <line x1={GRAPHE.x0} x2={GRAPHE.x1} y1={l.y} y2={l.y} style={{ stroke: 'var(--line)', strokeWidth: 1 }} />
            <text x={0} y={l.y + 4} style={TEXTE_AXE}>{l.libelle}</text>
          </g>
        ))}

        {parKm && sel != null && g.zones[sel] && (
          <rect
            x={g.zones[sel].x}
            y={GRAPHE.y0}
            width={g.zones[sel].w}
            height={GRAPHE.y1 - GRAPHE.y0}
            style={{ fill: 'var(--ink)', fillOpacity: OPACITE_KM }}
          />
        )}

        {g.bandes.map((b, i) => {
          const effort = b.genre === 'effort'
          return (
            <g key={i}>
              <rect
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={2}
                style={{ fill: effort ? `var(--zone-${zone}-tint)` : 'var(--track)' }}
              />
              <line
                x1={b.x}
                x2={b.x2}
                y1={b.cy}
                y2={b.cy}
                style={{ stroke: effort ? `var(--zone-${zone})` : 'var(--muted)', strokeWidth: 1.5 }}
              />
            </g>
          )
        })}

        {g.reel.map((points, i) => (
          <polyline
            key={i}
            points={points}
            style={{ fill: 'none', stroke: 'var(--ink)', strokeWidth: 2, strokeLinejoin: 'round' }}
          />
        ))}

        {g.graduations.map((t) => (
          <text key={`${t.libelle}-${t.x}`} x={t.x} y={GRAPHE.hauteur - 4} textAnchor={t.ancre} style={TEXTE_AXE}>
            {t.libelle}
          </text>
        ))}

        {parKm && g.zones.map((z, i) => (
          <rect
            key={i}
            x={z.x}
            y={0}
            width={z.w}
            height={GRAPHE.y1 + 4}
            onClick={() => setSel(i)}
            style={{ fill: 'transparent', cursor: 'pointer' }}
          />
        ))}
      </Boite>

      <Boite sx={{ display: 'flex', flexWrap: 'wrap', gap: space[12] }}>
        <Legende>
          {/* Mêmes couleurs que les bandes : celles de l'intensité s'il y a un effort. */}
          <Boite sx={{
            width: '14px', height: '8px', borderRadius: radius.segment, boxSizing: 'border-box',
            bgcolor: aEffort ? `var(--zone-${zone}-tint)` : 'track',
            borderTop: `${border.contour} solid`, borderColor: aEffort ? `var(--zone-${zone})` : 'muted',
          }} />
          Cible
        </Legende>
        {g.reel.length > 0 && (
          <Legende>
            <Boite sx={{ width: '14px', height: border.contour, bgcolor: 'ink' }} />
            Réalisé
          </Legende>
        )}
      </Boite>

      {parKm && (
        <Texte variant="secondaire" aria-live="polite" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>
          {sel == null ? 'Touche un km pour le lire.' : ligneKm(etapes[sel], sel)}
        </Texte>
      )}
    </Carte>
  )
}

const Legende = ({ children }) => (
  <Texte variant="legende" component="span" sx={{ display: 'flex', alignItems: 'center', gap: space[4], color: 'muted' }}>
    {children}
  </Texte>
)

export default PaceChart
