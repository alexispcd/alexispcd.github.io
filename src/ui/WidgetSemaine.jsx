import { space } from '../styles/tokens'
import BarreProgression from './BarreProgression'
import MarqueSeance from './MarqueSeance'
import { useValeurAnimee } from './useValeurAnimee'
import { WIDGET_SX } from './widget'
import Boite from './Boite'
import Appuyable from './Appuyable'
import Texte from './Texte'

// Nombre avec une décimale et virgule française : 35,2.
const uneDecimale = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',')

/**
 * Widget de l'Accueil qui résume la semaine en cours : « Semaine 5 », km faits (qui
 * défilent en 400 ms) sur km prévus, BarreProgression de 5 px plafonnée, puis les 7
 * jours en initiales, aujourd'hui en gras ink, une MarqueSeance par séance (petit
 * point track sans séance). Toute la surface est un bouton (`onClick`, `label`).
 * - numero, faits et prevus (km), part (0 à 1).
 * - jours : [{ initiale, iso, aujourdhui, marque: { etat, zone } | null }].
 */
const WidgetSemaine = ({ numero, faits, prevus, part, jours, onClick, label, sx }) => {
  const anime = useValeurAnimee(faits)
  return (
    <Appuyable onClick={onClick} aria-label={label} sx={{ ...WIDGET_SX, ...sx }}>
      <Texte variant="legende" component="span" sx={{ fontWeight: 600, color: 'muted' }}>
        {`Semaine ${numero ?? ''}`}
      </Texte>
      <Boite component="span" sx={{ display: 'flex', alignItems: 'baseline', gap: space[4], mt: space[4], fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        <Texte variant="chiffre-widget" component="span">{uneDecimale(anime)}</Texte>
        <Texte variant="secondaire" component="span" sx={{ color: 'muted' }}>{`/ ${uneDecimale(prevus)} km`}</Texte>
      </Boite>
      <BarreProgression valeur={part * 100} max={100} widget label={`${Math.round(part * 100)} % des km prévus`} />
      <Boite component="span" sx={{ mt: 'auto', display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: space[2] }}>
        {jours.map((j) => (
          <Boite key={j.iso} component="span" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space[4] }}>
            <Texte
              variant="etiquette"
              component="span"
              sx={{ textTransform: 'none', letterSpacing: 0, fontWeight: j.aujourdhui ? 700 : 400, color: j.aujourdhui ? 'ink' : 'muted' }}
            >
              {j.initiale}
            </Texte>
            {j.marque
              ? <MarqueSeance etat={j.marque.etat} zone={j.marque.zone} />
              : <MarqueSeance etat="aucune" />}
          </Boite>
        ))}
      </Boite>
    </Appuyable>
  )
}

export default WidgetSemaine
