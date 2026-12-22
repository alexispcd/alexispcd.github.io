import { useRef, useState } from 'react'
import Bouton from '../ui/Bouton'
import Carte from '../ui/Carte'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { useMessage } from '../ui/useMessage'
import { useRouvrir } from '../ui/useRouvrir'
import { texteErreur } from '../lib/reseau'
import { HAUT_BARRE } from '../components/AppHeader'
import { SPACE_BAS, radius, space } from '../styles/tokens'
import { Croix } from '../ui/Icones'
import { focusContour } from '../ui/appui'
import { DURATION } from '../styles/motion'
import { HAUTEUR_CASE } from './CaseRepas'
import GrilleMenus from './GrilleMenus'
import CoinsArrondis from './CoinsArrondis'
import ActualiserRepas from './ActualiserRepas'
import { useTirerActualiser } from '../ui/useTirerActualiser'
import ProchainRepas from './ProchainRepas'
import FeuilleChoix from './FeuilleChoix'
import FeuilleRepas from './FeuilleRepas'
import { HAUTEUR_BARRE, OMBRE_FLOTTANTE as OMBRE } from '../ui/barreFlottante'
import { useBarre, useEspaceBarre } from '../ui/useBarre'
import { ilYa, stockParPlat } from './plats'
import {
  JOURS_PASSES, clesDe, indexer, joursGrille, libelleRepas, ligneDePart, momentCourant, moinsUnePart, ouvertAuPlacement,
  phraseDehors, piedPlacement, placementsDe, placesDe, plusUnePart, prochainRepas, proposer, quand, resumeRepas, somme,
  titreRetrait,
} from './menus'
import {
  actualiser, annulerDehors, aujourdhui, changerPlaces, deplacerRepas, heure, mettreDehors, placer, remplacer,
  retirerPart, useMagasin,
} from './magasin'
import Boite from '../ui/Boite'
import Appuyable from '../ui/Appuyable'
import Texte from '../ui/Texte'

const ECART = 5
// Bouton de page (52) et l'écart de 12 au-dessus de la barre d'onglets.
const HAUTEUR_BOUTONS = 64

/**
 * Onglet Menus : prochain repas, puis la grille de 3 jours
 * passés à 14 jours à venir (midi et soir), qui défile seule et s'ouvre sur aujourd'hui.
 * Toucher un repas vide ouvre le choix du plat, un repas rempli ses actions (un plat
 * par ligne, qui ouvre les siennes : Modifier, Voir la recette, Supprimer). Un plat
 * choisi se place dans la grille même, en mode placement : bandeau ink (plat, parts
 * placées), boutons flottants au-dessus de la barre d'onglets (« Enregistrer » noir, croix
 * sur carré blanc pour annuler) et − et + sur chaque repas à venir qui a de la place.
 */
const Menus = () => {
  const { plats, lots, dernieres, creneaux, surbrillance } = useMagasin()
  const { afficher } = useMessage()
  const espace = useEspaceBarre()
  const { cote, bas } = useBarre()
  const basBouton = `calc(${bas == null ? SPACE_BAS : `${bas}px`} + ${HAUTEUR_BARRE + 12}px)`
  const [feuille, setFeuille] = useState(null)
  const [ouverte, setOuverte] = useState(false)
  // Repas en cours de déplacement (clé), en attendant le repas de destination.
  const [deplacement, setDeplacement] = useState(null)
  // Plat en cours de placement dans la grille : { plat, source, disponibles, alloc }.
  const [placement, setPlacement] = useState(null)
  const rouvrir = useRouvrir(ouverte || Boolean(deplacement) || Boolean(placement))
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

  const ouvrir = (f) => {
    setFeuille((avant) => ({ ...f, cleFeuille: (avant?.cleFeuille ?? 0) + 1 }))
    setOuverte(true)
  }
  const fermer = () => setOuverte(false)
  const enchainer = (f) => {
    fermer()
    setTimeout(() => ouvrir(f), DURATION.close)
  }
  // auRefus : après le message, quand l'envoi a échoué.
  const essayer = (promesse, phrase, auRefus) => promesse.catch((e) => {
    afficher(texteErreur(e, phrase))
    auRefus?.()
  })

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
        remplacer(index[f.cle], ancienne, { dishId: choix.plat.id, from: choix.type, portions }),
        "Le plat n'a pas pu être changé. Réessaie.",
      )
      return
    }
    fermer()
    const congelo = choix.type === 'freezer'
    setPlacement({
      plat: choix.plat,
      source: choix.type,
      disponibles: choix.disponibles,
      alloc: proposer(index, cles, congelo ? choix.disponibles : choix.plat.usual_portions, f.cle, courant),
    })
  }

  const plafond = placement?.source === 'freezer' ? placement.disponibles : null
  const placees = placement ? somme(placement.alloc) : 0
  const enregistrerPlacement = () => {
    const { plat, source, alloc } = placement
    setPlacement(null)
    essayer(
      placer({ dishId: plat.id, placements: placementsDe(alloc, cles), from: source }),
      "Les parts n'ont pas pu être placées. Réessaie.",
      () => rouvrir(() => setPlacement(placement)),
    )
  }

  // Tirer la grille vers le bas depuis le haut relit les données du foyer.
  const { brancher: brancherTirer, etat: tirage } = useTirerActualiser({ actualiser })

  const defilerAujourdhui = (el) => {
    brancherTirer(el)
    if (!el || defile.current) return
    defile.current = true
    el.scrollTop = JOURS_PASSES * (HAUTEUR_CASE + ECART)
  }

  const repasOuvert = feuille?.type === 'repas' ? index[feuille.cle] : null

  return (
    <>
      <Boite sx={{
        height: '100%', display: 'flex', flexDirection: 'column', gap: space[12], px: space[16],
        pt: `calc(${HAUT_BARRE} + ${space[16]})`, overflow: 'hidden',
      }}>
        {placement ? (
          <Carte sx={{ bgcolor: 'ink', color: 'on-ink', gap: space[8], py: space[12], flexShrink: 0 }}>
            <Boite sx={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
              <Texte variant="corps-fort" sx={{ color: 'on-ink', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {placement.plat.name}
              </Texte>
              <Texte variant="secondaire" aria-live="polite" sx={{ color: 'on-ink', opacity: 0.7 }}>
                {piedPlacement({ total: placement.disponibles, placees, source: placement.source })}
              </Texte>
            </Boite>
          </Carte>
        ) : deplacement ? (
          <Carte sx={{ bgcolor: 'ink', color: 'on-ink', flexDirection: 'row', alignItems: 'center', gap: space[8], py: space[8], pr: space[8], flexShrink: 0 }}>
            <Texte variant="corps" sx={{ flex: 1, color: 'on-ink' }}>
              Touche le repas de destination
            </Texte>
            <Bouton variante="chip" petit onClick={() => setDeplacement(null)} sx={{ px: space[12] }}>Annuler</Bouton>
          </Carte>
        ) : prochain && (
          <ProchainRepas
            quand={quand(prochain, jour)}
            plats={index[prochain].parts.map((p) => ({ id: p.id, name: p.nom, jow_url: parId[p.dish_id]?.jow_url }))}
          />
        )}

        <Boite sx={{ flex: 1, minHeight: 0, position: 'relative' }}>
          <CoinsArrondis sx={{ top: 0 }} />
          <ActualiserRepas etat={tirage} sx={{ top: space[8] }} />
          <GrilleMenus
            jours={jours}
            index={index}
            jour={jour}
            deplacement={deplacement}
            placement={placement && {
              alloc: placement.alloc,
              ouvert: (c) => ouvertAuPlacement(index, cles, c, courant) || Boolean(placement.alloc[c]),
              plusPossible: (c) => plusUnePart(placement.alloc, index, c, plafond) !== placement.alloc,
              onPlus: (c) => setPlacement((p) => ({ ...p, alloc: plusUnePart(p.alloc, index, c, plafond) })),
              onMoins: (c) => setPlacement((p) => ({ ...p, alloc: moinsUnePart(p.alloc, c) })),
            }}
            surbrillance={surbrillance}
            espace={placement ? `calc(${espace} + ${HAUTEUR_BOUTONS}px)` : espace}
            refDefiler={defilerAujourdhui}
            onToucher={toucher}
            onDeplacer={(de, vers) => essayer(deplacerRepas(de, vers), "Le repas n'a pas pu être déplacé. Réessaie.")}
          />
        </Boite>
      </Boite>

      {placement && (
        <Boite sx={{ position: 'fixed', zIndex: 1100, left: cote, right: cote, bottom: basBouton, display: 'flex', gap: space[8] }}>
          <Bouton
            niveau="page"
            disabled={placees === 0}
            raison="Place au moins une part."
            raisonDansBarre
            onClick={enregistrerPlacement}
            sx={{
              flex: 1, boxShadow: OMBRE,
              '&.est-desactive': { bgcolor: 'surface', color: 'muted', boxShadow: `${OMBRE}, inset 0 0 0 1px var(--line)` },
            }}
          >
            Enregistrer
          </Bouton>
          <Appuyable
            aria-label="Annuler le placement"
            onClick={() => setPlacement(null)}
            sx={{
              width: 52, height: 52, flexShrink: 0, borderRadius: radius.card, bgcolor: 'surface', color: 'ink',
              boxShadow: `${OMBRE}, inset 0 0 0 1px var(--line)`, ...focusContour,
            }}
          >
            <Croix taille={20} />
          </Appuyable>
        </Boite>
      )}

      {feuille?.type === 'choix' && (
        <FeuilleChoix
          key={feuille.cleFeuille}
          ouverte={ouverte}
          titre={feuille.remplacement ? `Remplacer ${feuille.remplacement.nom}` : libelleRepas(feuille.cle)}
          sousTitre={feuille.remplacement ? libelleRepas(feuille.cle) : null}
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
      {feuille?.type === 'repas' && repasOuvert && (
        <FeuilleRepas
          key={feuille.cleFeuille}
          ouverte={ouverte}
          titre={libelleRepas(feuille.cle)}
          sousTitre={resumeRepas(repasOuvert)}
          parts={repasOuvert.parts}
          places={placesDe(repasOuvert)}
          onPlaces={(n) => essayer(changerPlaces(feuille.cle, n), "Le nombre de personnes n'a pas pu être changé. Réessaie.")}
          onPlat={(p) => enchainer({ type: 'plat', cle: feuille.cle, part: p })}
          onDeplacer={() => setDeplacement(feuille.cle)}
          onDehors={() => enchainer({ type: 'dehors', cle: feuille.cle, parts: repasOuvert.parts })}
          onFermer={fermer}
        />
      )}
      {feuille?.type === 'plat' && (
        <FeuilleFlottante
          key={feuille.cleFeuille}
          ouverte={ouverte}
          onFermer={fermer}
          titre={`${feuille.part.nom} · ${ligneDePart(feuille.part)}`}
          lignes={[
            { libelle: 'Modifier', onClick: () => enchainer({ type: 'choix', cle: feuille.cle, remplacement: feuille.part }) },
            ...(parId[feuille.part.dish_id]?.jow_url
              ? [{ libelle: 'Voir la recette', href: parId[feuille.part.dish_id].jow_url }]
              : []),
            {
              libelle: 'Supprimer',
              onClick: () => {
                // Part du congélateur : y retourne ou est jetée. Part cuisinée : retirée.
                if (feuille.part.source === 'freezer') enchainer({ type: 'retrait', cle: feuille.cle, part: feuille.part })
                else essayer(retirerPart(index[feuille.cle].id, feuille.part), "Le plat n'a pas pu être supprimé du repas. Réessaie.")
              },
            },
          ]}
        />
      )}
      {feuille?.type === 'retrait' && (
        <FeuilleFlottante
          key={feuille.cleFeuille}
          ouverte={ouverte}
          onFermer={fermer}
          titre={titreRetrait(feuille.part)}
          lignes={[
            { libelle: 'Remettre au congélateur', onClick: () => essayer(retirerPart(index[feuille.cle].id, feuille.part, true), "Le plat n'a pas pu être supprimé du repas. Réessaie.") },
            { libelle: feuille.part.portions > 1 ? 'Jeter les parts' : 'Jeter la part', onClick: () => essayer(retirerPart(index[feuille.cle].id, feuille.part), "Le plat n'a pas pu être supprimé du repas. Réessaie.") },
          ]}
          fermerLibelle="Annuler"
        />
      )}
      {feuille?.type === 'dehors' && (
        <FeuilleFlottante
          key={feuille.cleFeuille}
          ouverte={ouverte}
          onFermer={fermer}
          titre={phraseDehors(feuille.parts)}
          lignes={[
            { libelle: 'Dehors', onClick: () => essayer(mettreDehors(feuille.cle), "Le repas n'a pas pu être enregistré. Réessaie.") },
          ]}
          fermerLibelle="Annuler"
        />
      )}
    </>
  )
}

export default Menus
