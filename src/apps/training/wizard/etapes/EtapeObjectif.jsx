import Option from '../../../../ui/Option'
import RouesDuree from '../../../../ui/RouesDuree'
import { formatGoalTime } from '../../constants'
import { nomSource } from '../../../../../supabase/functions/_shared/sources/catalog.ts'
import { paliers, predictionSec, resolveDistanceM } from '../draft'
import EnTeteEtape from './EnTeteEtape'
import Groupe from './Groupe'

const SOUS_LIGNES = { realiste: 'ta prédiction actuelle', ambitieux: 'prédiction -2 %', tresAmbitieux: 'prédiction -4 %' }

/**
 * Étape 6 : l'objectif. Trois paliers tirés de la prédiction de la source pour la
 * distance choisie, et « Autre temps » qui affiche les roues ; sans prédiction (sans
 * source, ou distance sans prédiction), les roues directement.
 */
const EtapeObjectif = ({ draft, patch }) => {
  const prediction = predictionSec(draft)
  const options = paliers(prediction)

  if (!options.length) {
    // Les roues partent de 5:00 /km sur la distance ; le temps compte dès qu'elles bougent.
    const depart = Math.round((resolveDistanceM(draft) / 1000) * 300)
    return (
      <>
        <EnTeteEtape titre="Quel temps vises-tu ?" sousLigne="Règle ton temps pour le jour de la course." />
        <RouesDuree
          secondes={draft.goalSec ?? depart}
          onChange={(goalSec) => patch({ goalSec, objectif: 'autre' })}
        />
      </>
    )
  }

  return (
    <>
      <EnTeteEtape
        titre="Quel temps vises-tu ?"
        sousLigne={`D'après ta prédiction de ${nomSource(draft.source)} : ${formatGoalTime(prediction)}.`}
      />
      <Groupe label="Temps visé">
        {options.map((p) => (
          <Option
            key={p.cle}
            libelle={p.libelle}
            sousLigne={SOUS_LIGNES[p.cle]}
            valeur={formatGoalTime(p.sec)}
            choisie={draft.objectif === p.cle}
            onClick={() => patch({ objectif: p.cle })}
          />
        ))}
        <Option
          libelle="Autre temps"
          sousLigne="à régler toi-même"
          valeur={draft.objectif === 'autre' && draft.goalSec ? formatGoalTime(draft.goalSec) : null}
          chevron
          choisie={draft.objectif === 'autre'}
          onClick={() => patch({ objectif: 'autre', goalSec: draft.goalSec || prediction })}
        />
      </Groupe>
      {draft.objectif === 'autre' && (
        <RouesDuree secondes={draft.goalSec ?? prediction} onChange={(goalSec) => patch({ goalSec })} />
      )}
    </>
  )
}

export default EtapeObjectif
