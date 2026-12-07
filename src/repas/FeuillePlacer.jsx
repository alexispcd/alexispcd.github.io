import { useState } from 'react'
import { Box, ButtonBase, Typography } from '@mui/material'
import Compteur from '../ui/Compteur'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { Moins, Plus } from '../ui/Icones'
import { focusContour } from '../ui/appui'
import { radius, space } from '../styles/tokens'
import {
  MOMENTS, cle, libelleJour, libelleRepas, libres, piedPlacement, placementsDe, proposer, somme,
} from './menus'
import { blocFeuille, titreFeuille } from './styles'

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`

const petitRond = {
  width: 32, height: 32, flexShrink: 0, borderRadius: radius.pill, color: 'on-ink',
  bgcolor: 'color-mix(in srgb, var(--on-ink) 18%, transparent)', ...focusContour,
  '&.Mui-disabled': { opacity: 0.35, color: 'on-ink' },
}

/**
 * Mini-grille pour répartir les parts d'un plat, dès aujourd'hui : toucher un repas libre
 * y pose une part, − et + ajustent. Une répartition est proposée à l'ouverture, à partir
 * du repas touché. Pour un plat cuisiné pour l'occasion (`direct`), le nombre de parts
 * se règle en haut et des parts peuvent partir au congélateur ; les autres restent à cuisiner.
 */
const FeuillePlacer = ({
  ouverte, plat, source, disponibles, jours, index, cles, depuis, premier, onPlacer, onRetirerListe, onFermer,
}) => {
  const [parts, setParts] = useState(source === 'direct' ? plat.usual_portions : disponibles)
  const [alloc, setAlloc] = useState(() => proposer(index, cles, parts, depuis, premier))
  const [congeler, setCongeler] = useState(0)

  const placees = somme(alloc)
  const plein = placees + congeler >= parts

  const changerParts = (n) => {
    setParts(n)
    setCongeler(0)
    setAlloc(proposer(index, cles, n, depuis, premier))
  }
  const plus = (c) => {
    if ((alloc[c] ?? 0) >= libres(index[c]) || plein) return
    setAlloc({ ...alloc, [c]: (alloc[c] ?? 0) + 1 })
  }
  const moins = (c) => {
    const suivant = { ...alloc, [c]: (alloc[c] ?? 0) - 1 }
    if (suivant[c] <= 0) delete suivant[c]
    setAlloc(suivant)
  }

  const valider = () => onPlacer({
    placements: placementsDe(alloc, cles),
    congeler,
    reste: source === 'direct' ? parts - placees - congeler : 0,
  })

  const lignes = [{ libelle: 'Enregistrer', disabled: placees + congeler === 0, onClick: valider }]
  if (source === 'to_cook') lignes.push({ libelle: 'Retirer de « À cuisiner »', onClick: onRetirerListe })

  return (
    <FeuilleFlottante ouverte={ouverte} onFermer={onFermer} libelleAria={`Placer ${plat.name}`} lignes={lignes} fermerLibelle="Annuler">
      <Box sx={titreFeuille}>
        <Typography variant="titre-barre" component="h2">{plat.name}</Typography>
        {source !== 'direct' && (
          <Typography variant="secondaire" sx={{ color: 'muted' }}>
            {source === 'freezer' ? `${pluriel(disponibles, 'part')} au congélateur` : `${pluriel(disponibles, 'part')} à cuisiner`}
          </Typography>
        )}
      </Box>
      {source === 'direct' && (
        <Box sx={{ ...blocFeuille, py: 0 }}>
          <Compteur
            libelle="Parts cuisinées"
            valeur={parts}
            min={1}
            max={40}
            onChange={changerParts}
            labelMoins="Une part de moins"
            labelPlus="Une part de plus"
          />
        </Box>
      )}
      <Box sx={{ ...blocFeuille, pt: 0, gap: 0 }}>
        <Box sx={{ maxHeight: '40dvh', overflowY: 'auto', overscrollBehavior: 'contain' }}>
          <Box sx={{
            position: 'sticky', top: 0, zIndex: 1, bgcolor: 'surface', display: 'grid',
            gridTemplateColumns: '52px minmax(0,1fr) minmax(0,1fr)', gap: space[4], pt: space[12], pb: space[4],
          }}>
            <span />
            <Typography variant="etiquette" sx={{ color: 'muted' }}>Midi</Typography>
            <Typography variant="etiquette" sx={{ color: 'muted' }}>Soir</Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '52px minmax(0,1fr) minmax(0,1fr)', gap: space[4], alignItems: 'center' }}>
            {jours.map((jour, i) => (
              <Box key={jour} sx={{ display: 'contents' }}>
                <Typography variant="legende" sx={{ fontWeight: 700 }}>
                  <Box component="span" sx={i === 0 ? { px: '6px', py: '2px', borderRadius: '8px', bgcolor: 'ink', color: 'on-ink' } : undefined}>
                    {libelleJour(jour)}
                  </Box>
                </Typography>
                {MOMENTS.map((m) => {
                  const c = cle(jour, m)
                  const n = alloc[c] ?? 0
                  const max = libres(index[c])
                  const complet = max === 0
                  const deja = index[c]?.eaten_out ? ['Dehors'] : (index[c]?.parts ?? []).map((p) => p.nom)
                  if (n > 0) {
                    return (
                      <Box key={c} sx={{
                        height: 44, borderRadius: radius.inner, bgcolor: 'ink', color: 'on-ink', display: 'flex',
                        alignItems: 'center', justifyContent: 'space-between', px: '6px',
                      }}>
                        <ButtonBase aria-label={`Une part de moins, ${libelleRepas(c)}`} onClick={() => moins(c)} sx={petitRond}><Moins taille={16} /></ButtonBase>
                        <Typography variant="corps-fort" sx={{ color: 'on-ink', fontWeight: 700 }}>{`x${n}`}</Typography>
                        <ButtonBase aria-label={`Une part de plus, ${libelleRepas(c)}`} disabled={n >= max || plein} onClick={() => plus(c)} sx={petitRond}><Plus taille={16} /></ButtonBase>
                      </Box>
                    )
                  }
                  return (
                    <ButtonBase
                      key={c}
                      aria-label={complet ? `${libelleRepas(c)}, complet` : `Placer une part ${libelleRepas(c)}`}
                      aria-disabled={complet || plein}
                      onClick={() => plus(c)}
                      sx={{
                        height: 44, minWidth: 0, borderRadius: radius.inner, px: space[8], flexDirection: 'column',
                        alignItems: 'flex-start', justifyContent: 'center', textAlign: 'left',
                        ...(complet ? { bgcolor: 'chip', color: 'muted' } : { boxShadow: 'inset 0 0 0 1px var(--line)', color: 'ink' }),
                        ...focusContour,
                      }}
                    >
                      {deja.slice(0, 2).map((nom, k) => (
                        <Box key={k} component="span" sx={{ fontSize: 11, lineHeight: '14px', color: 'muted', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {nom}
                        </Box>
                      ))}
                    </ButtonBase>
                  )
                })}
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
      {source === 'direct' && (
        <Box sx={{ ...blocFeuille, py: 0 }}>
          <Compteur
            libelle="Au congélateur"
            valeur={congeler}
            min={0}
            max={parts - placees}
            onChange={setCongeler}
            labelMoins="Une part de moins au congélateur"
            labelPlus="Une part de plus au congélateur"
          />
        </Box>
      )}
      <Typography variant="secondaire" sx={{ color: 'muted', px: space[16], pb: space[12], pt: source === 'direct' ? 0 : space[4] }}>
        {piedPlacement({ total: parts, placees, congelees: congeler, source })}
      </Typography>
    </FeuilleFlottante>
  )
}

export default FeuillePlacer
