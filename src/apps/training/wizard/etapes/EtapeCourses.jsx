import { useState } from 'react'
import { space, textStyles } from '../../../../styles/tokens'
import Carte from '../../../../ui/Carte'
import LigneSaisie from '../../../../ui/LigneSaisie'
import FeuilleFlottante from '../../../../ui/FeuilleFlottante'
import RouesDuree from '../../../../ui/RouesDuree'
import { formatShortDayAnnee } from '../../../../lib/dates'
import { formatDistance, formatGoalTime } from '../../constants'
import { todayISODate } from '../draft'
import EnTeteEtape from './EnTeteEtape'
import ChoixDate from './ChoixDate'
import Boite from '../../../../ui/Boite'
import Texte from '../../../../ui/Texte'

/** « 10 km, dim 12 avr 2026 ». */
const sousLigneCourse = (r) => [formatDistance(r.distance_m), formatShortDayAnnee(r.date)].filter(Boolean).join(', ')

/** Écran « Ajouter une course » : nom, distance, date et temps. */
const AjoutCourse = ({ course, setCourse }) => {
  const [feuille, setFeuille] = useState(null) // 'date' | 'temps' | null
  const [temps, setTemps] = useState(course.timeSec || 0)
  const changer = (champ) => setCourse((c) => ({ ...c, ...champ }))
  // Sans temps saisi, les roues partent de 5:00 /km sur la distance indiquée.
  const ouvrirTemps = () => {
    const km = Number(String(course.distanceKm).replace(',', '.'))
    setTemps(course.timeSec || (km > 0 ? Math.round(km * 300) : 0))
    setFeuille('temps')
  }
  return (
    <>
      <EnTeteEtape titre="Ajouter une course" sousLigne="Une course déjà courue, avec ton temps réel." />
      <Carte sansMarge>
        <LigneSaisie
          type="texte"
          libelle="Nom"
          valeur={course.name}
          onChange={(name) => changer({ name })}
          placeholder="10 km de Vannes"
          inputProps={{ id: 'course-nom', maxLength: 60, autoCapitalize: 'sentences' }}
        />
        <LigneSaisie
          type="nombre"
          libelle="Distance"
          valeur={course.distanceKm}
          onChange={(distanceKm) => changer({ distanceKm })}
          placeholder="km"
          inputProps={{ id: 'course-distance' }}
        />
        <LigneSaisie
          libelle="Date"
          valeur={course.date ? formatShortDayAnnee(course.date) : 'Choisir'}
          onClick={() => setFeuille('date')}
        />
        <LigneSaisie
          libelle="Temps"
          valeur={course.timeSec ? formatGoalTime(course.timeSec) : 'Choisir'}
          onClick={ouvrirTemps}
        />
      </Carte>
      <ChoixDate
        ouverte={feuille === 'date'}
        onFermer={() => setFeuille(null)}
        titre="Date de la course"
        valeur={course.date}
        max={todayISODate()}
        onValider={(date) => changer({ date })}
      />
      <FeuilleFlottante
        ouverte={feuille === 'temps'}
        onFermer={() => setFeuille(null)}
        libelleAria="Ton temps"
        lignes={[{ libelle: 'Appliquer', onClick: () => changer({ timeSec: temps }) }]}
        fermerLibelle="Annuler"
      >
        <Boite sx={{ display: 'flex', flexDirection: 'column', pt: space[16] }}>
          <Texte component="h2" sx={{ ...textStyles['titre-barre'], fontWeight: 700, px: space[16] }}>Ton temps</Texte>
          <RouesDuree sansCarte libelle="Ton temps" secondes={temps} onChange={setTemps} />
        </Boite>
      </FeuilleFlottante>
    </>
  )
}

/**
 * Étape 7 : dernières courses, facultatives, saisies à la main. Une ligne par course
 * (toucher : la retirer), puis « Ajouter une course » qui ouvre l'écran de saisie.
 * - course : course en cours d'ajout (l'assistant porte la barre « Annuler » et « Ajouter »), null sinon.
 */
const EtapeCourses = ({ draft, patch, course, setCourse, onAjouter }) => {
  const [cible, setCible] = useState(null) // course touchée, gardée pendant la fermeture
  const [feuille, setFeuille] = useState(false)

  if (course) return <AjoutCourse course={course} setCourse={setCourse} />

  const retirer = () => patch({ previousRaces: draft.previousRaces.filter((r) => r !== cible) })

  return (
    <>
      <EnTeteEtape
        titre="Tes dernières courses"
        sousLigne="Facultatif. Tes résultats récents aident à régler les allures."
      />
      <Carte sansMarge>
        {draft.previousRaces.map((r, i) => (
          <LigneSaisie
            key={`${r.name}-${r.date}-${i}`}
            libelle={r.name}
            sousLigne={sousLigneCourse(r)}
            valeur={formatGoalTime(r.time_sec)}
            onClick={() => { setCible(r); setFeuille(true) }}
          />
        ))}
        <LigneSaisie type="action" libelle="Ajouter une course" onClick={onAjouter} />
      </Carte>
      <FeuilleFlottante
        ouverte={feuille}
        onFermer={() => setFeuille(false)}
        titre={cible?.name ?? ''}
        lignes={[{ libelle: 'Retirer la course', onClick: retirer }]}
      />
    </>
  )
}

export default EtapeCourses
