import { useState } from 'react'
import FeuilleDate from '../../../../ui/FeuilleDate'
import { moisDe } from '../../../../ui/calendrier'
import { formatShortDay } from '../../../../lib/dates'
import { todayISODate } from '../draft'

/**
 * Feuille Date de l'assistant (date de course, date de début, date d'une course passée) :
 * le jour touché est retenu dans la feuille, la ligne « Valider le … » le confirme ; sans
 * jour choisi, « Valider » le demande.
 * - ouverte, onFermer, titre, sousTitre, min, max.
 * - valeur : date déjà choisie (ISO) ou vide ; la feuille s'ouvre sur son mois.
 * - onValider(date) : la date confirmée.
 */
const ChoixDate = ({ ouverte, onFermer, titre, sousTitre, valeur, min, max, onValider }) => {
  const aujourdhui = todayISODate()
  const depart = valeur || (min && min > aujourdhui ? min : aujourdhui)
  const [choix, setChoix] = useState({ jour: valeur || '', mois: moisDe(depart) })
  // Réouverture : la feuille repart de la valeur du brouillon (ajustement au rendu).
  const [ouverteAvant, setOuverteAvant] = useState(ouverte)
  if (ouverte !== ouverteAvant) {
    setOuverteAvant(ouverte)
    if (ouverte) setChoix({ jour: valeur || '', mois: moisDe(depart) })
  }

  return (
    <FeuilleDate
      ouverte={ouverte}
      onFermer={onFermer}
      titre={titre}
      sousTitre={sousTitre}
      mois={choix.mois}
      onMois={(mois) => setChoix((c) => ({ ...c, mois }))}
      valeur={choix.jour}
      min={min}
      max={max}
      aujourdhui={aujourdhui}
      onChoisir={(jour) => setChoix((c) => ({ ...c, jour }))}
      ligne={choix.jour
        ? { libelle: `Valider le ${formatShortDay(choix.jour)}`, onClick: () => onValider(choix.jour) }
        : { libelle: 'Valider', raison: 'Choisis un jour.' }}
    />
  )
}

export default ChoixDate
