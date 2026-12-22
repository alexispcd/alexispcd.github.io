import { useState } from 'react'
import { flushSync } from 'react-dom'
import { border, size, space } from '../../../styles/tokens'
import { useReduireAnimations } from '../../../ui/useReduireAnimations'
import BarreBas from '../../../ui/BarreBas'
import Bouton from '../../../ui/Bouton'
import Carte from '../../../ui/Carte'
import Compteur from '../../../ui/Compteur'
import FeuilleFlottante from '../../../ui/FeuilleFlottante'
import Page from '../../../ui/Page'
import { Alerte, ChevronDroit } from '../../../ui/Icones'
import { EXERCISE_INDEX } from '../../../../supabase/functions/_shared/strength/catalog.ts'
import { groupesDisponibles, themePourGroupe } from '../../../../supabase/functions/_shared/strength/compose.ts'
import {
  GROUP_LABELS, groupOfFocus, ROUNDS_MAX, ROUNDS_MIN, SUPERSETS_MAX, TRISET_FOCUS_LABELS,
} from '../../../../supabase/functions/_shared/strength/rules.ts'
import { bandOf } from '../content'
import Depli from '../compose/Depli'
import { ligneBouton } from '../compose/ligne'
import AjusterExercice from './AjusterExercice'
import CarteBloc from './CarteBloc'
import FicheExercice from './FicheExercice'
import ListeTriable from './ListeTriable'
import {
  actifs, ajouterSuperset, ajusterExercice, bandesJouees, changerTheme, changerTours, deplacerExercice,
  enleverSuperset, exercicesDe, manqueDe, manques, maxDe, retirerExercice, retirerSuperset,
} from './modifier'
import { ligneDose } from './seance'
import Boite from '../../../ui/Boite'
import Appuyable from '../../../ui/Appuyable'
import Texte from '../../../ui/Texte'

const filet = { borderTop: `${border.filet} solid`, borderColor: 'line' }

const TYPE_DE = { warmup: 'warmup', cooldown: 'cooldown' }
const typeDe = (cle) => TYPE_DE[cle] ?? 'superset'
const idManque = (cle) => `manque-${cle}`
const idTitre = (cle) => `titre-bloc-${cle}`

// Réglage de départ d'Ajuster : la dose en attente et l'élastique affiché.
const reglageDe = (dose, bandsUsed) => ({ quantite: dose.duration_sec ?? dose.reps, kg: bandOf(dose, bandsUsed) })

/**
 * Séance de Modifier, tout dépliée : une carte par bloc (échauffement, supersets,
 * retour au calme), exercices et doses visibles d'un coup. Toucher un exercice ouvre sa
 * fiche (Ajuster, Remplacer, Retirer) ; un appui long le déplace dans son bloc. Superset :
 * Groupe dans l'en-tête, Tours, « Retirer ce superset ». « Enregistrer » dans la
 * BarreBas, seulement avec `avecBarre` (un changement et rien par-dessus : la barre est
 * rendue dans body, un parent caché ne la cacherait pas), jamais désactivé. Tout change
 * la séance en attente (etat, voir modifier.js), rien ne part avant « Enregistrer ».
 * - setEtat(fn) : mise à jour de la séance en attente, gardée par ModifierPage.
 * - session : la séance (bands_used pour les doses) ; bands, available, done : le compte.
 * - onAjouter(cle), onRemplacer(cle, slug) : ouvrent la liste d'exercices.
 * - onEnregistrer() : appelé seulement si chaque bloc a assez d'exercices ; sinon le
 *   premier bloc fautif prend le focus et dit ce qui manque.
 */
const EditeurExercices = ({
  etat, setEtat, session, bands, available, done, onAjouter, onRemplacer, onEnregistrer, avecBarre,
}) => {
  const sansAnim = useReduireAnimations()
  const [tentative, setTentative] = useState(false)
  // Feuille du groupe : { pour: id du superset, ou 'ajout', numero }, gardée pendant sa fermeture.
  const [feuille, setFeuille] = useState(null)
  const [feuilleOuverte, setFeuilleOuverte] = useState(false)
  // Fiche : { cle, slug, ex }, gardée pendant sa fermeture (ex : l'exercice à l'ouverture).
  const [fiche, setFiche] = useState(null)
  const [vue, setVue] = useState(null) // 'fiche' | 'ajuster' | null
  const [reglage, setReglage] = useState(null)

  const liste = actifs(etat)
  const bandsUsed = bandesJouees(etat, session.bands_used)

  const ouvrirFeuille = (pour, numero) => {
    setFeuille({ pour, numero })
    setFeuilleOuverte(true)
  }

  const choisirGroupe = (groupe) => {
    const pour = feuille?.pour
    if (pour === 'ajout') {
      const focus = themePourGroupe(groupe, liste, done, available)
      if (!focus) return
      setEtat((e) => ajouterSuperset(e, focus).etat)
      return
    }
    const cible = liste.find((s) => s.id === pour)
    if (!cible || groupOfFocus(cible.focus) === groupe) return
    const focus = themePourGroupe(groupe, liste.filter((s) => s.id !== pour), done, available)
    if (focus) setEtat((e) => changerTheme(e, pour, focus))
  }

  const ouvrirFiche = (cle, slug) => {
    const ex = exercicesDe(etat, cle).find((e) => e.slug === slug)
    if (!ex) return
    setFiche({ cle, slug, ex })
    setVue('fiche')
  }

  // L'exercice à jour, sinon celui de l'ouverture (retiré, la fiche se referme avec lui).
  const exFiche = fiche ? exercicesDe(etat, fiche.cle).find((e) => e.slug === fiche.slug) ?? fiche.ex : null

  const ouvrirAjuster = () => {
    if (!exFiche) return
    setReglage(reglageDe(exFiche.dose, bandsUsed))
    setVue('ajuster')
  }

  // Réglage gardé en attente, comme le reste : retour à la fiche, qui montre la nouvelle dose.
  const appliquerReglage = () => {
    const depart = reglageDe(exFiche.dose, bandsUsed)
    if (reglage.quantite !== depart.quantite || reglage.kg !== depart.kg) {
      setEtat((e) => ajusterExercice(e, fiche.cle, fiche.slug, reglage))
    }
    setVue('fiche')
  }

  const enregistrer = () => {
    const [premier] = manques(etat)
    if (!premier) {
      onEnregistrer()
      return
    }
    // La phrase et l'aria-describedby sont posés avant le focus, pour être annoncés avec lui.
    flushSync(() => setTentative(true))
    const titre = document.getElementById(idTitre(premier.cle))
    titre?.focus({ preventScroll: true })
    titre?.scrollIntoView({ block: 'center', behavior: sansAnim ? 'auto' : 'smooth' })
  }

  // Exercices, « Ajouter un exercice » et la phrase de ce qui manque, communs à tous les blocs.
  const exercices = (cle) => {
    const block = { type: typeDe(cle) }
    const manque = tentative ? manqueDe(etat, cle) : null
    const list = exercicesDe(etat, cle)
    return (
      <>
        <ListeTriable
          lignes={list.map((ex) => ({
            id: ex.slug,
            nom: EXERCISE_INDEX[ex.slug]?.name ?? ex.slug,
            dose: ligneDose(ex.dose, bandsUsed, block),
          }))}
          onOuvrir={(slug) => ouvrirFiche(cle, slug)}
          onDeplacer={(de, vers) => setEtat((e) => deplacerExercice(e, cle, de, vers))}
        />
        {list.length < maxDe(cle) && (
          <Appuyable onClick={() => onAjouter(cle)} sx={{ ...ligneBouton, ...filet, minHeight: size.ligne, color: 'muted' }}>
            <Texte variant="corps" component="span" sx={{ flex: '1 1 0' }}>Ajouter un exercice</Texte>
            <Boite component="span" sx={{ display: 'flex', flexShrink: 0 }}><ChevronDroit taille={16} /></Boite>
          </Appuyable>
        )}
        {manque && (
          <Boite id={idManque(cle)} sx={{ display: 'flex', alignItems: 'center', gap: space[8], pt: space[8], pb: space[8], color: 'ink' }}>
            <Boite component="span" sx={{ display: 'flex', flexShrink: 0 }}><Alerte taille={16} /></Boite>
            <Texte variant="corps-fort" component="span">{manque}</Texte>
          </Boite>
        )}
      </>
    )
  }

  const decritPar = (cle) => (tentative && manqueDe(etat, cle) ? idManque(cle) : undefined)

  return (
    <Page
      gap={space[12]}
      bas={avecBarre ? (
        <BarreBas>
          <Bouton variante="ink" onClick={enregistrer} sx={{ flex: 1, minWidth: 0 }}>Enregistrer</Bouton>
        </BarreBas>
      ) : null}
    >
      <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>
        Touche un exercice pour l'ajuster, le remplacer ou le retirer. Appui long pour le déplacer dans son bloc.
      </Texte>

      {/* Une seule colonne : une carte qui se referme ne laisse pas d'écart derrière elle. */}
      <Boite sx={{ display: 'flex', flexDirection: 'column' }}>
        <Boite sx={{ pb: space[12] }}>
          <CarteBloc titre="Échauffement" idTitre={idTitre('warmup')} decritPar={decritPar('warmup')}>
            {exercices('warmup')}
          </CarteBloc>
        </Boite>

        {etat.supersets.map((s) => {
          const numero = liste.indexOf(s) + 1
          return (
            <Depli
              key={s.id}
              ouvert={!s.retire}
              appear={s.apparait}
              onExited={() => setEtat((e) => enleverSuperset(e, s.id))}
            >
              <Boite sx={{ pb: space[12] }}>
                <CarteBloc
                  numero={numero > 0 ? numero : ''}
                  titre={TRISET_FOCUS_LABELS[s.focus] ?? ''}
                  idTitre={idTitre(s.id)}
                  decritPar={decritPar(s.id)}
                  droite={(
                    <Appuyable
                      aria-label={`Changer le groupe du superset ${numero}`}
                      onClick={() => ouvrirFeuille(s.id, numero)}
                      sx={{ ...ligneBouton, width: 'auto', gap: space[4], minHeight: size.cible, color: 'muted', flexShrink: 0 }}
                    >
                      <Texte variant="secondaire" component="span">{GROUP_LABELS[groupOfFocus(s.focus)] ?? ''}</Texte>
                      <Boite component="span" sx={{ display: 'flex' }}><ChevronDroit taille={16} /></Boite>
                    </Appuyable>
                  )}
                >
                  <Compteur
                    libelle="Tours"
                    valeur={s.rounds}
                    min={ROUNDS_MIN}
                    max={ROUNDS_MAX}
                    onChange={(v) => setEtat((e) => changerTours(e, s.id, v))}
                    labelMoins="Un tour de moins"
                    labelPlus="Un tour de plus"
                    sx={{ ...filet, minHeight: size.ligne }}
                  />
                  {exercices(s.id)}
                  {liste.length > 1 && (
                    <Appuyable
                      onClick={() => setEtat((e) => retirerSuperset(e, s.id))}
                      sx={{ ...ligneBouton, ...filet, minHeight: size.cible, color: 'muted' }}
                    >
                      <Texte variant="corps" component="span">Retirer ce superset</Texte>
                    </Appuyable>
                  )}
                </CarteBloc>
              </Boite>
            </Depli>
          )
        })}

        <Depli ouvert={liste.length < SUPERSETS_MAX}>
          <Boite sx={{ pb: space[12] }}>
            <Carte sansMarge>
              <Appuyable
                onClick={() => ouvrirFeuille('ajout', liste.length + 1)}
                sx={{ ...ligneBouton, minHeight: size.ligne, px: space[14], color: 'muted' }}
              >
                <Texte variant="corps-fort" component="span" sx={{ width: '14px', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                  {liste.length + 1}
                </Texte>
                <Texte variant="corps" component="span" sx={{ flex: '1 1 0' }}>Ajouter un superset</Texte>
                <Boite component="span" sx={{ display: 'flex', flexShrink: 0 }}><ChevronDroit taille={16} /></Boite>
              </Appuyable>
            </Carte>
          </Boite>
        </Depli>

        <CarteBloc titre="Retour au calme" idTitre={idTitre('cooldown')} decritPar={decritPar('cooldown')}>
          {exercices('cooldown')}
        </CarteBloc>
      </Boite>

      <FeuilleFlottante
        ouverte={feuilleOuverte}
        onFermer={() => setFeuilleOuverte(false)}
        titre={`Groupe du superset ${feuille?.numero ?? ''}`}
        lignes={groupesDisponibles(available).map((g) => ({ libelle: GROUP_LABELS[g], onClick: () => choisirGroupe(g) }))}
      />

      <FicheExercice
        ouverte={vue === 'fiche'}
        onFermer={() => setVue(null)}
        cible={exFiche ? { dose: exFiche.dose, block: { type: typeDe(fiche.cle) } } : null}
        bandsUsed={bandsUsed}
        bands={bands}
        enAttente
        onAjuster={ouvrirAjuster}
        onRemplacer={() => fiche && onRemplacer(fiche.cle, fiche.slug)}
        onRetirer={() => fiche && setEtat((e) => retirerExercice(e, fiche.cle, fiche.slug))}
      />

      <AjusterExercice
        ouverte={vue === 'ajuster'}
        slug={fiche?.slug}
        valeur={reglage}
        onChange={setReglage}
        bands={bands}
        libelle="Appliquer"
        onEnregistrer={appliquerReglage}
        onAnnuler={() => setVue('fiche')}
      />
    </Page>
  )
}

export default EditeurExercices
