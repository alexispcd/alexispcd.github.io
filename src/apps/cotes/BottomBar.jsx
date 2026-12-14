import { useState } from 'react'
import { SLIDERS, DEFAULT_PARAMS } from './utils'
import BarreBas from '../../ui/BarreBas'
import Boite from '../../ui/Boite'
import Bouton from '../../ui/Bouton'
import Curseur from '../../ui/Curseur'
import FeuilleFlottante from '../../ui/FeuilleFlottante'
import Texte from '../../ui/Texte'
import { Position } from '../../ui/Icones'
import { space } from '../../styles/tokens'

/**
 * Barre du bas de Côtes, selon la phase : consigne (idle), Filtres et « Rechercher ici »
 * (placed), Annuler (searching), Filtres et « Nouvelle recherche » (results).
 * Les filtres s'ouvrent dans une feuille, un curseur par réglage, appliqués tout de suite.
 */
const BottomBar = ({ phase, onSearch, onCancel, onReset, hasCustomParams, center, params, setParam }) => {
  const [filtres, setFiltres] = useState(false)

  // Fermeture sur changement de phase (recherche lancée ou remise à zéro), au rendu.
  const [prevPhase, setPrevPhase] = useState(phase)
  if (phase !== prevPhase) {
    setPrevPhase(phase)
    if (phase === 'searching' || phase === 'idle') setFiltres(false)
  }

  const isDefault = Object.keys(DEFAULT_PARAMS).every((k) => params[k] === DEFAULT_PARAMS[k])
  const resetParams = () => Object.entries(DEFAULT_PARAMS).forEach(([k, v]) => setParam(k, v))

  const boutonFiltres = (
    <Bouton variante="chip" onClick={() => setFiltres(true)} sx={{ flex: '1 1 0' }}>
      {hasCustomParams ? 'Filtres modifiés' : 'Filtres'}
    </Bouton>
  )

  return (
    <>
      <BarreBas>
        {phase === 'idle' && (
          <Texte variant="secondaire" sx={{ flex: '1 1 0', color: 'muted', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
            Touche la carte pour choisir un point
          </Texte>
        )}
        {phase === 'placed' && (
          <>
            {boutonFiltres}
            <Bouton variante="ink" disabled={!center} onClick={onSearch} sx={{ flex: '2 1 0' }}>Rechercher ici</Bouton>
          </>
        )}
        {phase === 'searching' && (
          <Bouton variante="chip" onClick={onCancel} sx={{ flex: '1 1 0' }}>Annuler</Bouton>
        )}
        {phase === 'results' && (
          <>
            {boutonFiltres}
            <Bouton variante="ink" onClick={onReset} sx={{ flex: '2 1 0', gap: space[8] }}>
              <Position taille={18} />
              Nouvelle recherche
            </Bouton>
          </>
        )}
      </BarreBas>

      <FeuilleFlottante
        ouverte={filtres}
        onFermer={() => setFiltres(false)}
        libelleAria="Filtres de la recherche"
        lignes={isDefault ? [] : [{ libelle: 'Réinitialiser', sansFermer: true, onClick: resetParams }]}
      >
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[16], p: space[16] }}>
          <Texte variant="titre-barre" component="h2" sx={{ fontWeight: 700 }}>Filtres</Texte>
          {SLIDERS.map((s) => (
            <Boite key={s.key} sx={{ display: 'flex', flexDirection: 'column', gap: space[4] }}>
              <Boite sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: space[12] }}>
                <Texte variant="corps">{s.label}</Texte>
                <Texte variant="corps-fort" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {s.range ? `${s.fmt(params[s.minKey])} à ${s.fmt(params[s.maxKey])}` : s.fmt(params[s.key])}
                </Texte>
              </Boite>
              <Curseur
                libelle={s.label}
                formater={s.fmt}
                min={s.min}
                max={s.max}
                pas={s.step}
                valeur={s.range ? [params[s.minKey], params[s.maxKey]] : params[s.key]}
                onChange={(v) => {
                  if (s.range) { setParam(s.minKey, v[0]); setParam(s.maxKey, v[1]) } else setParam(s.key, v)
                }}
              />
              {s.range && (
                <Boite sx={{ display: 'flex', justifyContent: 'space-between', mt: `-${space[8]}` }}>
                  <Texte variant="legende" sx={{ color: 'muted' }}>{s.fmt(s.min)}</Texte>
                  <Texte variant="legende" sx={{ color: 'muted' }}>{s.fmt(s.max)}</Texte>
                </Boite>
              )}
            </Boite>
          ))}
        </Boite>
      </FeuilleFlottante>
    </>
  )
}

export default BottomBar
