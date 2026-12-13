import Carte from '../../../../ui/Carte'
import LigneSaisie from '../../../../ui/LigneSaisie'
import { formatShortDay, formatShortDayAnnee } from '../../../../lib/dates'
import { formatDistance, formatGoalTime } from '../../constants'
import { nomSource } from '../../../../../supabase/functions/_shared/sources/catalog.ts'
import {
  DISTANCES, ETAPE, libelleSemaines, nombreSemaines, objectifSec, paliers, predictionSec,
  resolveDistanceM, resolveStartDate,
} from '../draft'
import EnTeteEtape from './EnTeteEtape'

const MANQUE = 'À compléter'

/** Distance affichée : « Semi », « 23,4 km », avec le dénivelé s'il y en a. */
const libelleDistance = (d) => {
  const m = resolveDistanceM(d)
  if (!m) return MANQUE
  const base = DISTANCES.find((x) => x.valeur === d.distancePreset)?.libelle ?? formatDistance(m)
  const dPlus = Number(String(d.elevationM).replace(',', '.'))
  return dPlus > 0 ? `${base} · ${Math.round(dPlus)} m D+` : base
}

/** Début d'une ligne de texte libre, coupé à 22 caractères. */
const extrait = (texte) => {
  const t = texte.trim().replace(/\s+/g, ' ')
  return t.length > 22 ? `${t.slice(0, 21)}…` : t
}

/** Étape 9 : une ligne par réponse, un tap ramène à son étape ; « Générer mon plan » est dans la barre. */
const EtapeRecap = ({ draft, goTo }) => {
  const debut = resolveStartDate(draft)
  const semaines = nombreSemaines(debut, draft.date)
  const objectif = objectifSec(draft)
  const palier = paliers(predictionSec(draft)).find((p) => p.cle === draft.objectif)
  const nbCourses = draft.previousRaces.length

  const lignes = [
    { libelle: 'Course', valeur: draft.name.trim() || MANQUE, etape: ETAPE.nom },
    { libelle: 'Date', valeur: draft.date ? formatShortDayAnnee(draft.date) : MANQUE, etape: ETAPE.date },
    { libelle: 'Distance', valeur: libelleDistance(draft), etape: ETAPE.distance },
    { libelle: 'Début', sousLigne: semaines ? libelleSemaines(semaines) : null, valeur: debut ? formatShortDay(debut) : MANQUE, etape: ETAPE.debut },
    { libelle: 'Source', valeur: draft.source ? nomSource(draft.source) : 'Aucune', etape: ETAPE.forme },
    { libelle: 'VMA', valeur: draft.vmaKmh ? `${draft.vmaKmh} km/h` : MANQUE, etape: ETAPE.forme },
    ...(draft.thresholdPace.trim() ? [{ libelle: 'Allure seuil', valeur: `${draft.thresholdPace.trim()} /km`, etape: ETAPE.forme }] : []),
    ...(draft.vo2max ? [{ libelle: 'VO2max', valeur: draft.vo2max, etape: ETAPE.forme }] : []),
    { libelle: 'Objectif', sousLigne: palier?.libelle ?? null, valeur: objectif ? formatGoalTime(objectif) : MANQUE, etape: ETAPE.objectif },
    { libelle: 'Dernières courses', valeur: nbCourses ? `${nbCourses} course${nbCourses > 1 ? 's' : ''}` : 'Aucune', etape: ETAPE.courses },
    { libelle: 'Remarques', valeur: draft.notes.trim() ? extrait(draft.notes) : 'Aucune', etape: ETAPE.remarques },
  ]

  return (
    <>
      <EnTeteEtape titre="Récapitulatif" sousLigne="Touche une réponse pour la changer." />
      <Carte sansMarge>
        {lignes.map((l) => (
          <LigneSaisie key={l.libelle} libelle={l.libelle} sousLigne={l.sousLigne} valeur={l.valeur} onClick={() => goTo(l.etape)} />
        ))}
      </Carte>
    </>
  )
}

export default EtapeRecap
