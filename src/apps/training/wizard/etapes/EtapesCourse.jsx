import { useState } from 'react'
import { space } from '../../../../styles/tokens'
import Carte from '../../../../ui/Carte'
import LigneSaisie from '../../../../ui/LigneSaisie'
import Option from '../../../../ui/Option'
import Bouton from '../../../../ui/Bouton'
import { formatShortDay, formatShortDayAnnee } from '../../../../lib/dates'
import { addDaysISO } from '../../constants'
import {
  DISTANCES, joursAvant, libelleSemaines, nextMondayISO, nombreSemaines, todayISODate,
} from '../draft'
import EnTeteEtape from './EnTeteEtape'
import Groupe from './Groupe'
import ChoixDate from './ChoixDate'
import Boite from '../../../../ui/Boite'
import Texte from '../../../../ui/Texte'

/** « demain », « dans 53 jours ». */
const libelleJours = (n) => (n === 1 ? 'demain' : `dans ${n} jours`)

/** Étape 1 : nom de la course, grande saisie. */
export const EtapeNom = ({ draft, patch }) => (
  <>
    <EnTeteEtape titre="Quelle course prépares-tu ?" sousLigne="Son nom sera celui de ton plan." />
    <Carte sansMarge>
      <LigneSaisie
        type="grande"
        libelle="Nom de la course"
        valeur={draft.name}
        onChange={(name) => patch({ name })}
        placeholder="Auray Vannes"
        inputProps={{ id: 'etape-nom', maxLength: 60, autoCapitalize: 'sentences', enterKeyHint: 'next' }}
      />
    </Carte>
  </>
)

/**
 * Étape 2 : date de la course, grosse date et « Changer la date » vers le calendrier.
 * - min : première date possible (demain par défaut ; lundi suivant dans Modifier le plan).
 */
export const EtapeDate = ({ draft, patch, min }) => {
  const [ouverte, setOuverte] = useState(false)
  const demain = min ?? addDaysISO(todayISODate(), 1)
  return (
    <>
      <EnTeteEtape titre="Quand a lieu la course ?" sousLigne="Ton plan se termine ce jour-là." />
      <Carte sx={{ gap: space[14] }}>
        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[2], pt: space[4], px: space[4] }}>
          {draft.date
            ? (
              <>
                <Texte variant="chiffre-widget">{formatShortDayAnnee(draft.date)}</Texte>
                <Texte variant="secondaire" sx={{ color: 'muted' }}>{libelleJours(joursAvant(draft.date))}</Texte>
              </>
            )
            : <Texte variant="chiffre-widget" sx={{ color: 'muted' }}>Aucune date</Texte>}
        </Boite>
        <Bouton variante="chip" pleineLargeur onClick={() => setOuverte(true)}>
          {draft.date ? 'Changer la date' : 'Choisir la date'}
        </Bouton>
      </Carte>
      <ChoixDate
        ouverte={ouverte}
        onFermer={() => setOuverte(false)}
        titre="Date de la course"
        valeur={draft.date}
        min={demain}
        onValider={(date) => patch({ date })}
      />
    </>
  )
}

/** Étape 3 : distance (Option) et dénivelé positif facultatif. */
export const EtapeDistance = ({ draft, patch }) => (
  <>
    <EnTeteEtape titre="Quelle distance ?" />
    <Groupe label="Distance">
      {DISTANCES.map((d) => (
        <Option
          key={d.valeur}
          libelle={d.libelle}
          compacte
          choisie={draft.distancePreset === d.valeur}
          onClick={() => patch({ distancePreset: d.valeur })}
        />
      ))}
      <Option
        libelle="Autre distance"
        compacte
        choisie={draft.distancePreset === 'autre'}
        onClick={() => patch({ distancePreset: 'autre' })}
      />
    </Groupe>
    <Carte sansMarge>
      {draft.distancePreset === 'autre' && (
        <LigneSaisie
          type="nombre"
          libelle="Distance"
          valeur={draft.distanceAutreKm}
          onChange={(distanceAutreKm) => patch({ distanceAutreKm })}
          placeholder="km"
          inputProps={{ id: 'etape-distance' }}
        />
      )}
      <LigneSaisie
        type="nombre"
        libelle="Dénivelé positif"
        sousLigne="facultatif, pour un trail"
        valeur={draft.elevationM}
        onChange={(elevationM) => patch({ elevationM })}
        placeholder="m"
        inputProps={{ id: 'etape-denivele', inputMode: 'numeric' }}
      />
    </Carte>
  </>
)

/** Étape 4 : début (Aujourd'hui, Lundi prochain, Autre date), avec le nombre de semaines. */
export const EtapeDebut = ({ draft, patch }) => {
  const [ouverte, setOuverte] = useState(false)
  const aujourdhui = todayISODate()
  const lundi = nextMondayISO()
  const semaines = (debut) => {
    const n = nombreSemaines(debut, draft.date)
    return n ? libelleSemaines(n) : null
  }
  return (
    <>
      <EnTeteEtape titre="Quand commences-tu ?" sousLigne={`Ton plan va jusqu'au ${formatShortDay(draft.date)}.`} />
      <Groupe label="Début du plan">
        <Option
          libelle="Aujourd'hui"
          sousLigne={formatShortDay(aujourdhui)}
          repere={semaines(aujourdhui)}
          choisie={draft.startChoice === 'today'}
          onClick={() => patch({ startChoice: 'today' })}
        />
        {lundi <= draft.date && (
          <Option
            libelle="Lundi prochain"
            sousLigne={formatShortDay(lundi)}
            repere={semaines(lundi)}
            choisie={draft.startChoice === 'monday'}
            onClick={() => patch({ startChoice: 'monday' })}
          />
        )}
        <Option
          libelle="Autre date"
          sousLigne={draft.startCustom ? formatShortDay(draft.startCustom) : 'au calendrier'}
          repere={draft.startCustom ? semaines(draft.startCustom) : null}
          chevron
          choisie={draft.startChoice === 'custom'}
          onClick={() => setOuverte(true)}
        />
      </Groupe>
      <ChoixDate
        ouverte={ouverte}
        onFermer={() => setOuverte(false)}
        titre="Début du plan"
        sousTitre={`Entre aujourd'hui et le ${formatShortDay(draft.date)}.`}
        valeur={draft.startCustom}
        min={aujourdhui}
        max={draft.date}
        onValider={(startCustom) => patch({ startChoice: 'custom', startCustom })}
      />
    </>
  )
}
