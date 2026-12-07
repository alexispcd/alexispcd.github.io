import { useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import Bouton from '../ui/Bouton'
import Carte from '../ui/Carte'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { useMessage } from '../ui/useMessage'
import { texteErreur } from '../lib/reseau'
import { HEADER_HEIGHT } from '../components/AppHeader'
import { radius, space } from '../styles/tokens'
import { DURATION } from '../styles/motion'
import EnTete from './EnTete'
import CaseRepas, { HAUTEUR_CASE } from './CaseRepas'
import ProchainRepas from './ProchainRepas'
import BandeauACuisiner from './BandeauACuisiner'
import FeuilleChoix from './FeuilleChoix'
import FeuillePlacer from './FeuillePlacer'
import FeuilleRepas from './FeuilleRepas'
import { useEspaceBarre } from './useBarre'
import { ilYa, stockParPlat } from './plats'
import {
  JOURS_PASSES, MOMENTS, cle, clesDe, indexer, joursGrille, libelleJour, libelleRepas, momentCourant,
  placesDe, prochainRepas, quand,
} from './menus'
import {
  annulerDehors, aujourdhui, changerPlaces, deplacerRepas, heure, mettreDehors, placer, remplacer,
  retirerACuisiner, retirerPart, useMagasin,
} from './magasin'

const ECART = 5
const COLONNES = '52px minmax(0,1fr) minmax(0,1fr)'

/**
 * Onglet Menus : prochain repas, bandeau « À cuisiner », puis la grille de 3 jours
 * passés à 14 jours à venir (midi et soir), qui défile seule et s'ouvre sur aujourd'hui.
 * Toucher un repas vide ouvre le choix du plat, un repas rempli ses actions.
 */
const Menus = () => {
  const { plats, lots, dernieres, aCuisiner, creneaux } = useMagasin()
  const { afficher } = useMessage()
  const espace = useEspaceBarre()
  const [feuille, setFeuille] = useState(null)
  const [ouverte, setOuverte] = useState(false)
  // Repas en cours de déplacement (clé), en attendant le repas de destination.
  const [deplacement, setDeplacement] = useState(null)
  const defile = useRef(false)

  const jour = aujourdhui()
  const jours = joursGrille(jour)
  const cles = clesDe(jours)
  const parId = Object.fromEntries(plats.map((p) => [p.id, p]))
  const index = indexer(creneaux.map((c) => ({
    ...c, parts: c.parts.map((p) => ({ ...p, nom: parId[p.dish_id]?.name ?? 'Plat supprimé' })),
  })))
  const courant = momentCourant(jour, heure())
  const stock = stockParPlat(lots)
  const prochain = prochainRepas(index, cles, courant)
  const lignesACuisiner = aCuisiner
    .filter((l) => parId[l.dish_id])
    .map((l) => ({ ...l, nom: parId[l.dish_id].name }))

  const ouvrir = (f) => {
    setFeuille((avant) => ({ ...f, cleFeuille: (avant?.cleFeuille ?? 0) + 1 }))
    setOuverte(true)
  }
  const fermer = () => setOuverte(false)
  const enchainer = (f) => {
    fermer()
    setTimeout(() => ouvrir(f), DURATION.close)
  }
  const essayer = (promesse, phrase) => promesse.catch((e) => afficher(texteErreur(e, phrase)))

  const toucher = (c) => {
    if (deplacement) {
      if (c !== deplacement) essayer(deplacerRepas(deplacement, c), "Le repas n'a pas pu être déplacé. Réessaie.")
      setDeplacement(null)
      return
    }
    const creneau = index[c]
    if (creneau?.parts.length) ouvrir({ type: 'repas', cle: c })
    else ouvrir({ type: 'choix', cle: c, dehors: Boolean(creneau?.eaten_out) })
  }

  const choisir = (choix) => {
    const f = feuille
    if (f.remplacement) {
      const ancienne = f.remplacement
      const portions = choix.type === 'direct' ? ancienne.portions : Math.min(ancienne.portions, choix.disponibles)
      fermer()
      essayer(
        remplacer(index[f.cle], ancienne, { dishId: choix.plat.id, from: choix.type, toCookId: choix.ligne?.id ?? null, portions }),
        "Le plat n'a pas pu être changé. Réessaie.",
      )
      return
    }
    enchainer({
      type: 'placer', plat: choix.plat, source: choix.type, disponibles: choix.disponibles,
      toCookId: choix.ligne?.id ?? null, depuis: f.cle,
    })
  }

  const placerParts = ({ placements, congeler, reste }) => essayer(
    placer({
      dishId: feuille.plat.id, placements, from: feuille.source, toCookId: feuille.toCookId,
      congeler, resteACuisiner: reste,
    }),
    "Les parts n'ont pas pu être placées. Réessaie.",
  )

  const defilerAujourdhui = (el) => {
    if (!el || defile.current) return
    defile.current = true
    el.scrollTop = JOURS_PASSES * (HAUTEUR_CASE + ECART)
  }

  const repasOuvert = feuille?.type === 'repas' ? index[feuille.cle] : null

  return (
    <>
      <EnTete titre="Menus" />
      <Box sx={{
        height: '100%', display: 'flex', flexDirection: 'column', gap: space[12], px: space[16],
        pt: `calc(${HEADER_HEIGHT}px + ${space[8]})`, overflow: 'hidden',
      }}>
        {deplacement ? (
          <Carte sx={{ bgcolor: 'ink', color: 'on-ink', flexDirection: 'row', alignItems: 'center', gap: space[8], py: space[8], pr: space[8], flexShrink: 0 }}>
            <Typography variant="corps" sx={{ flex: 1, color: 'on-ink' }}>
              Touche le repas de destination
            </Typography>
            <Bouton variante="chip" petit onClick={() => setDeplacement(null)} sx={{ px: space[12] }}>Annuler</Bouton>
          </Carte>
        ) : (
          <>
            {prochain && (
              <ProchainRepas
                quand={quand(prochain, jour)}
                plats={index[prochain].parts.map((p) => ({ id: p.id, name: p.nom, jow_url: parId[p.dish_id]?.jow_url }))}
              />
            )}
            <BandeauACuisiner
              lignes={lignesACuisiner}
              onChoisir={(l) => ouvrir({
                type: 'placer', plat: parId[l.dish_id], source: 'to_cook', disponibles: l.portions,
                toCookId: l.id, depuis: courant,
              })}
            />
          </>
        )}

        <Box sx={{
          flex: 1, minHeight: 0, bgcolor: 'surface', borderRadius: `${radius.card} ${radius.card} 0 0`, mx: 0,
          overflow: 'hidden',
        }}>
          <Box ref={defilerAujourdhui} sx={{ height: '100%', overflowY: 'auto', overscrollBehavior: 'none', px: space[12], pb: espace }}>
            <Box sx={{
              position: 'sticky', top: 0, zIndex: 1, bgcolor: 'surface', display: 'grid', gridTemplateColumns: COLONNES,
              gap: `${ECART}px`, pt: space[12], pb: `${ECART}px`,
            }}>
              <span />
              <Typography variant="etiquette" sx={{ color: 'muted' }}>Midi</Typography>
              <Typography variant="etiquette" sx={{ color: 'muted' }}>Soir</Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: COLONNES, gap: `${ECART}px`, alignItems: 'center' }}>
              {jours.map((j, i) => {
                const passe = i < JOURS_PASSES
                const estAujourdhui = j === jour
                return (
                  <Box key={j} sx={{ display: 'contents' }}>
                    <Typography variant="legende" sx={{ fontWeight: 700, color: passe ? 'muted' : 'ink', opacity: passe ? 0.45 : 1 }}>
                      <Box
                        component="span"
                        sx={estAujourdhui ? { px: '6px', py: '2px', borderRadius: '8px', bgcolor: 'ink', color: 'on-ink' } : undefined}
                      >
                        {libelleJour(j)}
                      </Box>
                    </Typography>
                    {MOMENTS.map((m) => {
                      const c = cle(j, m)
                      const creneau = index[c]
                      const lignes = (creneau?.parts ?? []).map((p) => ({
                        id: p.id, nom: p.nom, portions: p.portions, congele: p.source === 'freezer',
                      }))
                      return (
                        <Box key={c} sx={{ minWidth: 0, opacity: passe ? 0.45 : 1 }}>
                          <CaseRepas
                            libelle={`${libelleRepas(c)}${lignes.length ? ` : ${lignes.map((l) => l.nom).join(', ')}` : creneau?.eaten_out ? ' : dehors' : ', vide'}`}
                            lignes={lignes}
                            dehors={Boolean(creneau?.eaten_out)}
                            cible={Boolean(deplacement) && deplacement !== c}
                            source={deplacement === c}
                            onClick={() => toucher(c)}
                          />
                        </Box>
                      )
                    })}
                  </Box>
                )
              })}
            </Box>
          </Box>
        </Box>
      </Box>

      {feuille?.type === 'choix' && (
        <FeuilleChoix
          key={feuille.cleFeuille}
          ouverte={ouverte}
          titre={feuille.remplacement ? `Remplacer ${feuille.remplacement.nom}` : libelleRepas(feuille.cle)}
          sousTitre={feuille.remplacement ? libelleRepas(feuille.cle) : null}
          aCuisiner={aCuisiner}
          plats={plats}
          stock={stock}
          lots={lots}
          dernieres={dernieres}
          ilYa={ilYa}
          aujourdhui={jour}
          dehors={feuille.dehors}
          remplacement={feuille.remplacement}
          onDehors={() => {
            fermer()
            essayer(mettreDehors(feuille.cle), "Le repas n'a pas pu être enregistré. Réessaie.")
          }}
          onFinDehors={() => {
            fermer()
            essayer(annulerDehors(feuille.cle), "Le repas n'a pas pu être enregistré. Réessaie.")
          }}
          onChoisir={choisir}
          onFermer={fermer}
        />
      )}
      {feuille?.type === 'placer' && (
        <FeuillePlacer
          key={feuille.cleFeuille}
          ouverte={ouverte}
          plat={feuille.plat}
          source={feuille.source}
          disponibles={feuille.disponibles}
          jours={jours.slice(JOURS_PASSES)}
          index={index}
          cles={cles}
          depuis={feuille.depuis}
          premier={courant}
          onPlacer={placerParts}
          onRetirerListe={() => essayer(retirerACuisiner(feuille.toCookId), "Le plat n'a pas pu être retiré. Réessaie.")}
          onFermer={fermer}
        />
      )}
      {feuille?.type === 'repas' && repasOuvert && (
        <FeuilleRepas
          key={feuille.cleFeuille}
          ouverte={ouverte}
          titre={libelleRepas(feuille.cle)}
          parts={repasOuvert.parts}
          places={placesDe(repasOuvert)}
          onPlaces={(n) => essayer(changerPlaces(feuille.cle, n), "Les places n'ont pas pu être changées. Réessaie.")}
          onChanger={(p) => enchainer({ type: 'choix', cle: feuille.cle, remplacement: p })}
          onPasMange={(p) => enchainer({ type: 'pasMange', cle: feuille.cle, part: p })}
          onDeplacer={() => setDeplacement(feuille.cle)}
          onDehors={() => essayer(mettreDehors(feuille.cle), "Le repas n'a pas pu être enregistré. Réessaie.")}
          onFermer={fermer}
        />
      )}
      {feuille?.type === 'pasMange' && (
        <FeuilleFlottante
          ouverte={ouverte}
          onFermer={fermer}
          titre={`${feuille.part.nom} pas mangé : que deviennent ${feuille.part.portions > 1 ? `ses ${feuille.part.portions} parts` : 'sa part'} ?`}
          lignes={[
            feuille.part.source === 'freezer'
              ? { libelle: 'Remettre au congélateur', onClick: () => essayer(retirerPart(index[feuille.cle].id, feuille.part, 'freezer'), "Le repas n'a pas pu être modifié. Réessaie.") }
              : { libelle: 'Remettre à cuisiner', onClick: () => essayer(retirerPart(index[feuille.cle].id, feuille.part, 'to_cook'), "Le repas n'a pas pu être modifié. Réessaie.") },
            { libelle: 'Jeter les parts', onClick: () => essayer(retirerPart(index[feuille.cle].id, feuille.part, null), "Le repas n'a pas pu être modifié. Réessaie.") },
          ]}
          fermerLibelle="Annuler"
        />
      )}
    </>
  )
}

export default Menus
