import { useState } from 'react'
import { radius, space, textStyles } from '../styles/tokens'
import Apparition from '../ui/Apparition'
import BoutonIcone from '../ui/BoutonIcone'
import ControleSegmente from '../ui/ControleSegmente'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { useGardeFeuille } from '../ui/useGardeFeuille'
import { Croix } from '../ui/Icones'
import { PRIORITES, aujourdhuiLocal } from './jours'
import { changements, raisonEdition, saisieDe } from './edition'
import Boite from '../ui/Boite'
import Champ from '../ui/Champ'
import ManqueChamp from '../ui/ManqueChamp'
import Texte from '../ui/Texte'

const EFFORTS = [
  { valeur: 1, libelle: '1 point' },
  { valeur: 2, libelle: '2 points' },
  { valeur: 3, libelle: '3 points' },
]

const MODES = [
  { valeur: 'auto', libelle: 'Automatique' },
  { valeur: 'fixe', libelle: 'Jour fixe' },
]

const champ = {
  ...textStyles.corps, fontSize: '16px', bgcolor: 'chip', borderRadius: radius.inner,
  px: space[12], py: space[12], width: '100%',
}

const Etiquette = ({ children, htmlFor }) => (
  <Texte variant="etiquette" component="label" htmlFor={htmlFor} sx={{ color: 'muted' }}>{children}</Texte>
)

const Bloc = ({ children }) => (
  <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8], px: space[16], py: space[12], borderTop: '1px solid', borderColor: 'line' }}>
    {children}
  </Boite>
)

/** Champ facultatif avec sa croix pour le vider, et une aide quand il est vide. */
const ChampVidable = ({ id, type, valeur, onChange, retirer, aide }) => (
  <Boite>
    <Boite sx={{ display: 'flex', alignItems: 'center', gap: space[8] }}>
      <Champ id={id} type={type} value={valeur} onChange={(e) => onChange(e.target.value)} sx={{ ...champ, flex: 1 }} />
      {valeur && (
        <BoutonIcone label={retirer} onClick={() => onChange('')}>
          <Croix />
        </BoutonIcone>
      )}
    </Boite>
    <Apparition ouvert={!valeur} sx={{ pt: space[8] }}>
      <Texte variant="secondaire" sx={{ color: 'muted' }}>{aide}</Texte>
    </Apparition>
  </Boite>
)

/**
 * Feuille « Modifier la tâche », ouverte depuis la feuille d'actions d'une tâche.
 * Remontée à chaque ouverture (clé posée par l'accueil) : la saisie repart de la tâche.
 * - reprise : { saisie, alerte } d'un envoi qui a échoué, remis à la réouverture.
 * - Fermée avec un changement, elle demande confirmation (useGardeFeuille).
 * - onEnregistrer(champs, saisie) : seulement les champs changés ; rien de changé, la
 *   feuille se ferme sans appel. La saisie entière sert à rouvrir après un échec.
 */
const FeuilleModifier = ({ ouverte, tache, reprise = null, onFermer, onEnregistrer }) => {
  const [origine] = useState(() => (tache ? saisieDe(tache) : null))
  const [saisie, setSaisie] = useState(reprise?.saisie ?? origine)
  const garde = useGardeFeuille({
    ouverte, onFermer, douce: true, change: Boolean(origine && saisie) && Object.keys(changements(origine, saisie)).length > 0,
  })
  if (!tache || !saisie) return null

  const changer = (champs) => setSaisie((s) => ({ ...s, ...champs }))
  const raison = raisonEdition(saisie)

  const enregistrer = () => {
    const champs = changements(origine, saisie)
    onFermer()
    if (Object.keys(champs).length > 0) onEnregistrer(champs, saisie)
  }

  return (
    <>
    <FeuilleFlottante
      douce
      {...garde.feuille}
      libelleAria="Modifier la tâche"
      alerte={reprise?.alerte}
      lignes={[{ libelle: 'Enregistrer', onClick: enregistrer, raison, champ: saisie.title.trim() ? 'tache-jour' : 'tache-titre', sansFermer: true }]}
      fermerLibelle="Annuler"
    >
      <Texte variant="titre-barre" component="h2" sx={{ textAlign: 'center', py: space[14], px: space[16] }}>
        Modifier la tâche
      </Texte>

      <Bloc>
        <Etiquette htmlFor="tache-titre">Quoi</Etiquette>
        <Champ
          id="tache-titre"
          value={saisie.title}
          onChange={(e) => changer({ title: e.target.value.slice(0, 200) })}
          multiline
          maxRows={4}
          sx={champ}
        />
        <ManqueChamp champ="tache-titre" />
      </Bloc>

      <Bloc>
        <Etiquette>Jour</Etiquette>
        <ControleSegmente
          label="Jour"
          options={MODES}
          valeur={saisie.mode}
          onChange={(mode) => changer({ mode, jour: saisie.jour && saisie.jour >= aujourdhuiLocal() ? saisie.jour : aujourdhuiLocal() })}
        />
        {/* Un bloc sans écart : l'Apparition refermée ne laisse pas d'espace en trop. */}
        <Boite>
          <Apparition ouvert={saisie.mode === 'fixe'}>
            <Champ
              id="tache-jour"
              type="date"
              value={saisie.jour}
              onChange={(e) => changer({ jour: e.target.value })}
              inputProps={{ min: aujourdhuiLocal(), 'aria-label': 'Jour fixe' }}
              sx={champ}
            />
            <ManqueChamp champ="tache-jour" sx={{ pt: space[8] }} />
          </Apparition>
          <Apparition ouvert={saisie.mode !== 'fixe'}>
            <Texte variant="secondaire" sx={{ color: 'muted' }}>Le planning choisit le jour selon la place.</Texte>
          </Apparition>
        </Boite>
      </Bloc>

      <Bloc>
        <Etiquette htmlFor="tache-rappel">Rappel</Etiquette>
        <ChampVidable
          id="tache-rappel"
          type="datetime-local"
          valeur={saisie.rappel}
          onChange={(rappel) => changer({ rappel })}
          retirer="Retirer le rappel"
          aide="Facultatif : une notification à cette heure-là."
        />
      </Bloc>

      <Bloc>
        <Etiquette htmlFor="tache-echeance">Échéance</Etiquette>
        <ChampVidable
          id="tache-echeance"
          type="date"
          valeur={saisie.deadline}
          onChange={(deadline) => changer({ deadline })}
          retirer="Retirer l'échéance"
          aide="Facultative : sans échéance, la tâche passe quand il y a de la place."
        />
      </Bloc>

      <Bloc>
        <Etiquette>Priorité</Etiquette>
        <ControleSegmente label="Priorité" options={PRIORITES} valeur={saisie.priority} onChange={(priority) => changer({ priority })} />
      </Bloc>

      <Bloc>
        <Etiquette>Effort</Etiquette>
        <ControleSegmente label="Effort" options={EFFORTS} valeur={saisie.points ?? 2} onChange={(points) => changer({ points })} />
      </Bloc>

      <Bloc>
        <Etiquette htmlFor="tache-notes">Précisions</Etiquette>
        <Champ
          id="tache-notes"
          value={saisie.notes}
          onChange={(e) => changer({ notes: e.target.value.slice(0, 2000) })}
          placeholder="Facultatif"
          multiline
          minRows={3}
          sx={champ}
        />
      </Bloc>

    </FeuilleFlottante>
    {garde.confirmation}
    </>
  )
}

export default FeuilleModifier
