import { useState } from 'react'
import FeuilleFlottante from './FeuilleFlottante'

/**
 * Garde d'une feuille de saisie : la fermer (à côté, « Annuler », Échap) avec un
 * changement demande confirmation, comme la fiche d'un compte de l'Administration.
 * - ouverte, onFermer : ceux de la feuille ; change : la saisie diffère de son départ.
 * Renvoie `feuille` ({ ouverte, onFermer } à poser sur la FeuilleFlottante) et
 * `confirmation`, à rendre à côté d'elle. Une ligne qui ferme sans perdre de saisie
 * (Enregistrer, Archiver) appelle le `onFermer` du parent, avec `sansFermer`.
 */
export const useGardeFeuille = ({ ouverte, onFermer, change, douce = false }) => {
  const [demande, setDemande] = useState(false)

  return {
    feuille: {
      ouverte: ouverte && !demande,
      onFermer: () => (change ? setDemande(true) : onFermer()),
    },
    confirmation: (
      <FeuilleFlottante
        douce={douce}
        ouverte={ouverte && demande}
        onFermer={() => setDemande(false)}
        titre="Tes changements ne sont pas enregistrés."
        lignes={[{ libelle: 'Quitter sans enregistrer', sansFermer: true, onClick: () => { onFermer(); setDemande(false) } }]}
        fermerLibelle="Rester"
      />
    ),
  }
}
