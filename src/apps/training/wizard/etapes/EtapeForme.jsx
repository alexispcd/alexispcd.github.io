import { useEffect, useRef, useState } from 'react'
import { space } from '../../../../styles/tokens'
import Carte from '../../../../ui/Carte'
import LigneSaisie from '../../../../ui/LigneSaisie'
import Bouton from '../../../../ui/Bouton'
import BarreAttente from '../../../../ui/BarreAttente'
import FeuilleFlottante from '../../../../ui/FeuilleFlottante'
import { useAction } from '../../../../ui/useAction'
import { DUREES } from '../../../../lib/durees'
import { getFormeSource } from '../../../../lib/sources'
import { SOURCES, getSource, nomSource } from '../../../../../supabase/functions/_shared/sources/catalog.ts'
import LogoSource from '../../../compte/LogoSource'
import { donneForme } from '../draft'
import EnTeteEtape from './EnTeteEtape'
import Boite from '../../../../ui/Boite'
import Texte from '../../../../ui/Texte'

const PREDICTIONS = [['five_k', '5 km'], ['ten_k', '10 km'], ['half', 'Semi'], ['marathon', 'Marathon']]

const SANS_SOURCE = 'Sans source, tu valides tes séances à la main et rien n\'est envoyé sur ta montre.'

/** Valeurs du brouillon tirées du bilan importé. */
const depuisBilan = (f) => ({
  formeImportee: true,
  vmaKmh: f.vma_derived != null ? String(f.vma_derived).replace('.', ',') : '',
  thresholdPace: f.threshold_pace ?? '',
  vo2max: f.vo2max != null ? String(f.vo2max) : '',
  predictions: f.predictions ?? null,
})

/**
 * Étape 5 : la forme. Ligne « Source » en tête (feuille « Source de ce plan »), puis selon
 * la source : import automatique et valeurs modifiables, « Connecter », « Importer mon
 * bilan » (retour de connexion ou import en échec), ou saisie à la main.
 * - connectees : ids des sources connectées, null pendant la lecture.
 * - apresConnexion : retour d'une connexion lancée ici, l'import attend le bouton.
 * - connexion : useConnexionSource de l'assistant ; onConnecter(id) garde le brouillon et part.
 */
const EtapeForme = ({ draft, patch, connectees, apresConnexion, connexion, onConnecter }) => {
  const [feuille, setFeuille] = useState(false)
  const source = draft.source
  const nom = nomSource(source)
  const connectee = Boolean(source) && (connectees ?? []).includes(source)
  const avecForme = Boolean(source) && donneForme(source)

  const importAction = useAction({
    attente: 'Import de ta forme',
    duree: DUREES.actionCourte,
    echec: 'L\'import de ta forme n\'a pas abouti. Réessaie.',
  })
  // Source dont l'import a échoué : le bouton « Importer mon bilan » prend le relais.
  const [echecImport, setEchecImport] = useState(null)
  const importer = async () => {
    const id = source
    const { ok, valeur } = await importAction.lancer(() => getFormeSource(id))
    if (ok) patch(depuisBilan(valeur))
    else setEchecImport(id)
  }

  // Import automatique, une fois par source, quand la source connectée donne la forme.
  const tentee = useRef(null)
  const importAuto = connectee && avecForme && !draft.formeImportee && !apresConnexion
  useEffect(() => {
    if (!importAuto || tentee.current === source) return
    tentee.current = source
    importer()
  }, [importAuto, source]) // eslint-disable-line react-hooks/exhaustive-deps

  const choisir = (id) => {
    if (id === source) return
    patch({ source: id, formeImportee: false, predictions: null, objectif: null })
  }

  const autres = SOURCES.filter((s) => !(connectees ?? []).includes(s.id))
  const lignes = [
    ...(connectees ?? []).filter(getSource).map((id) => ({
      libelle: nomSource(id), icone: <LogoSource logo={getSource(id).logo} />, onClick: () => choisir(id),
    })),
    ...autres.map((s) => ({
      libelle: `${s.nom}, à connecter`, icone: <LogoSource logo={s.logo} />, onClick: () => choisir(s.id),
    })),
    { libelle: 'Aucune, je saisis à la main', onClick: () => choisir(null) },
  ]

  const pret = connectees != null
  const saisie = pret && (!source || !avecForme || draft.formeImportee)
  const preds = draft.formeImportee ? draft.predictions : null

  return (
    <>
      <EnTeteEtape titre="Ta forme du moment" sousLigne="Ces repères calibrent les allures de ton plan." />

      <Carte sansMarge>
        <LigneSaisie
          libelle="Source"
          valeur={!pret ? '' : source ? nom : 'Aucune'}
          gauche={source ? <LogoSource logo={getSource(source)?.logo} /> : null}
          disabled={connectees == null || importAction.enCours || connexion.enCours}
          onClick={() => setFeuille(true)}
        />
      </Carte>

      <BarreAttente place="carte" {...connexion.barre} />
      <BarreAttente place="carte" {...importAction.barre} />

      {source && !connectee && connectees != null && !connexion.barre.visible && (
        <Carte sx={{ gap: space[14] }}>
          <Texte variant="secondaire" sx={{ color: 'muted', pt: space[4], px: space[4] }}>
            {`Connecte ${nom} pour importer ta forme, retrouver tes activités et envoyer tes séances sur ta montre.`}
          </Texte>
          <Bouton pleineLargeur onClick={() => onConnecter(source)}>{`Connecter ${nom}`}</Bouton>
        </Carte>
      )}

      {connectee && avecForme && !draft.formeImportee && !importAction.barre.visible && (apresConnexion || echecImport === source) && (
        <Carte sx={{ gap: space[14] }}>
          <Texte variant="secondaire" sx={{ color: 'muted', pt: space[4], px: space[4] }}>
            {`${nom} est connectée. Importe ton bilan pour remplir ta forme.`}
          </Texte>
          <Bouton pleineLargeur onClick={importer}>Importer mon bilan</Bouton>
        </Carte>
      )}

      {saisie && (
        <Carte sansMarge>
          <LigneSaisie
            type="nombre"
            libelle="VMA"
            sousLigne={draft.formeImportee ? 'estimée d\'après ta VO2max' : 'en km/h'}
            valeur={draft.vmaKmh}
            onChange={(vmaKmh) => patch({ vmaKmh })}
            placeholder="km/h"
            inputProps={{ id: 'etape-vma' }}
          />
          <LigneSaisie
            type="texte"
            libelle="Allure seuil"
            sousLigne="facultatif"
            valeur={draft.thresholdPace}
            onChange={(thresholdPace) => patch({ thresholdPace })}
            placeholder="m:ss /km"
            inputProps={{ id: 'etape-seuil', inputMode: 'numeric' }}
          />
          <LigneSaisie
            type="nombre"
            libelle="VO2max"
            sousLigne="facultatif"
            valeur={draft.vo2max}
            onChange={(vo2max) => patch({ vo2max })}
            placeholder="-"
            inputProps={{ inputMode: 'numeric' }}
          />
        </Carte>
      )}

      {preds && (
        <Carte sx={{ gap: space[8] }}>
          <Texte variant="etiquette" component="h2" sx={{ color: 'muted', pt: space[4], px: space[4] }}>
            {`Prédictions de ${nom}`}
          </Texte>
          <Boite sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: space[8], px: space[4], pb: space[4] }}>
            {PREDICTIONS.filter(([k]) => preds[k]).map(([k, libelle]) => (
              <Boite key={k} sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <Texte variant="corps-fort" sx={{ fontVariantNumeric: 'tabular-nums' }}>{preds[k]}</Texte>
                <Texte variant="legende" sx={{ color: 'muted' }}>{libelle}</Texte>
              </Boite>
            ))}
          </Boite>
        </Carte>
      )}

      {pret && !source && (
        <Texte variant="secondaire" sx={{ color: 'muted', px: space[4] }}>{SANS_SOURCE}</Texte>
      )}

      <FeuilleFlottante
        ouverte={feuille}
        onFermer={() => setFeuille(false)}
        titre="Source de ce plan"
        lignes={lignes}
      />
    </>
  )
}

export default EtapeForme
