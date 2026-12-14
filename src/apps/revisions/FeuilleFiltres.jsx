import { cardAngles, cardTypes, themes } from './data'
import { EMPTY_FILTERS } from './leitner'
import { labelOf } from './labels'
import { nombreFiltres } from './filtres'
import Boite from '../../ui/Boite'
import FeuilleFlottante from '../../ui/FeuilleFlottante'
import PastilleACocher from '../../ui/PastilleACocher'
import Texte from '../../ui/Texte'
import { space } from '../../styles/tokens'

const Groupe = ({ libelle, options, choisis, onBasculer, onTous }) => (
  <Boite role="group" aria-label={libelle} sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
    <Texte variant="etiquette" sx={{ color: 'muted' }}>{libelle}</Texte>
    <Boite sx={{ display: 'flex', flexWrap: 'wrap', gap: space[8] }}>
      <PastilleACocher choisie={choisis.length === 0} onClick={onTous}>Tous</PastilleACocher>
      {options.map((o) => (
        <PastilleACocher key={o.value} choisie={choisis.includes(o.value)} onClick={() => onBasculer(o.value)}>
          {o.label}
        </PastilleACocher>
      ))}
    </Boite>
  </Boite>
)

/**
 * Filtres de la session de révision, dans une feuille : thème, type et angle,
 * cumulables, appliqués tout de suite (le compteur de la page suit).
 */
const FeuilleFiltres = ({ ouverte, onFermer, filters, onChange, total }) => {
  const basculer = (groupe, valeur) => onChange({
    ...filters,
    [groupe]: filters[groupe].includes(valeur)
      ? filters[groupe].filter((v) => v !== valeur)
      : [...filters[groupe], valeur],
  })
  const tous = (groupe) => onChange({ ...filters, [groupe]: [] })

  return (
    <FeuilleFlottante
      ouverte={ouverte}
      onFermer={onFermer}
      libelleAria="Filtres de la session"
      lignes={nombreFiltres(filters) > 0 ? [{ libelle: 'Tout effacer', sansFermer: true, onClick: () => onChange(EMPTY_FILTERS) }] : []}
    >
      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[24], p: space[16] }}>
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[2] }}>
          <Texte variant="titre-barre" component="h2" sx={{ fontWeight: 700 }}>Filtres</Texte>
          <Texte variant="secondaire" sx={{ color: 'muted' }} aria-live="polite">
            {total} carte{total > 1 ? 's' : ''} à réviser
          </Texte>
        </Boite>
        <Groupe
          libelle="Thème"
          options={themes.map((t) => ({ value: t.themeId, label: t.theme }))}
          choisis={filters.themes}
          onBasculer={(v) => basculer('themes', v)}
          onTous={() => tous('themes')}
        />
        <Groupe
          libelle="Type"
          options={cardTypes.map((t) => ({ value: t, label: labelOf(t) }))}
          choisis={filters.types}
          onBasculer={(v) => basculer('types', v)}
          onTous={() => tous('types')}
        />
        <Groupe
          libelle="Angle"
          options={cardAngles.map((a) => ({ value: a, label: labelOf(a) }))}
          choisis={filters.angles}
          onBasculer={(v) => basculer('angles', v)}
          onTous={() => tous('angles')}
        />
      </Boite>
    </FeuilleFlottante>
  )
}

export default FeuilleFiltres
