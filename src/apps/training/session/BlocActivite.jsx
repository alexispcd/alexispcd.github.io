import { size, space } from '../../../styles/tokens'
import Carte from '../../../ui/Carte'
import LigneSaisie from '../../../ui/LigneSaisie'
import BarreAttente from '../../../ui/BarreAttente'
import { DUREES } from '../../../lib/durees'
import { NOM_SOURCE, formatGoalTime, formatPace, formatShortDay } from '../constants'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

const PHRASE_LISTE = `Trouvées sur ${NOM_SOURCE} autour du créneau. Plusieurs si la séance a été enregistrée en morceaux (3 au plus).`
const PHRASE_EXPIREE = `La connexion à ${NOM_SOURCE} a expiré. Reconnecte-la pour retrouver ton activité, ou indique le jour.`
const PHRASE_ECHEC = 'La recherche de tes activités n\'a pas abouti.'

// Distance à deux décimales avec une virgule (« 9,58 km ») : formatKm n'en garde qu'une.
const km = (m) => (m ? `${(m / 1000).toFixed(2).replace('.', ',')} km` : null)

/** Sous-ligne d'une activité : « 9,58 km, 49:29, 5:10 /km ». */
const chiffres = (c) => [
  km(c.distance_m),
  formatGoalTime(c.duration_sec),
  c.avg_pace_sec ? `${formatPace(c.avg_pace_sec)} /km` : null,
].filter(Boolean).join(', ')

const phraseVide = (plage) => (plage
  ? `Rien trouvé sur ${NOM_SOURCE} ${plage}. Indique le jour de la séance.`
  : `Rien trouvé sur ${NOM_SOURCE}. Indique le jour de la séance.`)

/**
 * Partie « Activité » de la page « Valider la séance » de Training.
 * - etat : 'recherche' | 'liste' | 'vide' | 'expiree' | 'echec'.
 * - attente : props de visibilité de la BarreAttente de la recherche (useFinAttente).
 * - candidats, selection ({ ids, sans }), onActivite(labelId), onSans : liste à cocher.
 * - jour (yyyy-MM-dd), onJour : ligne « Jour de la séance », qui ouvre la feuille Date.
 * - plage : texte de la fenêtre de recherche (« entre le lun 2 et le mer 4 nov »).
 * - onReconnecter, onReessayer : lignes de la connexion expirée et de l'échec.
 * - reconnexion : props de la BarreAttente du lancement de la connexion ; tant
 *   qu'elle est visible, elle prend la place de la ligne « Reconnecter Coros ».
 */
const BlocActivite = ({
  etat, attente, candidats, selection, onActivite, onSans, jour, onJour, plage, onReconnecter, onReessayer, reconnexion,
}) => {
  const ligneJour = (
    <LigneSaisie type="choix" libelle="Jour de la séance" valeur={formatShortDay(jour)} onClick={onJour} />
  )

  let phrase
  let contenu
  if (etat === 'recherche') {
    phrase = `Recherche sur ${NOM_SOURCE} autour du créneau.`
    contenu = (
      <Boite sx={{ px: space[14], py: space[16] }}>
        <BarreAttente place="section" phrase="Recherche des activités" duree={DUREES.rechercheActivites} {...attente} />
      </Boite>
    )
  } else if (etat === 'liste') {
    phrase = PHRASE_LISTE
    contenu = (
      <>
        {candidats.map((c) => (
          <LigneSaisie
            key={c.labelId}
            type="cocher"
            double
            libelle={formatShortDay(c.date)}
            sousLigne={chiffres(c) || null}
            coche={!selection.sans && selection.ids.includes(c.labelId)}
            onClick={() => onActivite(c.labelId)}
          />
        ))}
        <LigneSaisie
          type="cocher"
          double
          libelle="Sans activité"
          sousLigne="Tu indiques le jour, rien n'est analysé"
          coche={selection.sans}
          onClick={onSans}
        />
        {selection.sans && ligneJour}
      </>
    )
  } else if (etat === 'expiree') {
    phrase = PHRASE_EXPIREE
    contenu = (
      <>
        {reconnexion?.visible
          ? (
            <Boite sx={{ minHeight: size.ligne, px: space[16], display: 'flex', alignItems: 'center' }}>
              <BarreAttente place="barre" {...reconnexion} sx={{ flex: 1, minWidth: 0 }} />
            </Boite>
          )
          : <LigneSaisie type="choix" libelle={`Reconnecter ${NOM_SOURCE}`} onClick={onReconnecter} />}
        {ligneJour}
      </>
    )
  } else if (etat === 'echec') {
    phrase = PHRASE_ECHEC
    contenu = (
      <>
        <LigneSaisie type="choix" libelle="Réessayer" onClick={onReessayer} />
        {ligneJour}
      </>
    )
  } else {
    phrase = phraseVide(plage)
    contenu = ligneJour
  }

  return (
    <Boite component="section" sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
      <Texte variant="etiquette" component="h2" sx={{ color: 'muted', px: space[4] }}>Activité</Texte>
      <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>{phrase}</Texte>
      <Carte sansMarge>{contenu}</Carte>
    </Boite>
  )
}

export default BlocActivite
