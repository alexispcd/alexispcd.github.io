import { useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { texteErreur } from '../lib/reseau'
import { space } from '../styles/tokens'
import Page from '../ui/Page'
import Carte from '../ui/Carte'
import Bouton from '../ui/Bouton'
import BarreProgression from '../ui/BarreProgression'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import EnTete from './EnTete'
import { bilanImport, compter } from './collecte'
import { importerPaquet } from './collecteApi'
import { decouper, estFichierAudio, fusionnerEcoutes, lireFichierExport } from './export'

const ETAPES = [
  'Dans Spotify, sur le web : Compte, Confidentialité, puis « Historique de streaming étendu ».',
  'Spotify envoie un e-mail sous 30 jours au plus. Télécharge le zip et ouvre-le dans Fichiers.',
  'Ici, choisis tous les fichiers Streaming_History_Audio. Les autres sont laissés de côté.',
]

const Bloc = ({ titre, children }) => (
  <Carte sx={{ gap: space[14] }}>
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8], pt: space[4], px: space[4] }}>
      <Texte variant="titre-barre" component="h2" sx={{ fontWeight: 700 }}>{titre}</Texte>
      {children}
    </Boite>
  </Carte>
)

/**
 * Import de l'export Spotify (lot M1) : les fichiers sont lus dans le navigateur
 * (src/meloflow/export.js), seuls le titre, l'instant, la durée et le passage partent,
 * par paquets de 1000. Un envoi coupé se reprend au paquet en échec : les écoutes
 * déjà enregistrées ne sont pas doublées.
 */
const Import = () => {
  const navigate = useAppNavigate()
  const location = useLocation()
  const champ = useRef(null)
  // { etape: 'choix' | 'lecture' | 'envoi' | 'fini' | 'echec', ... }
  const [etat, setEtat] = useState({ etape: 'choix' })
  const occupe = etat.etape === 'lecture' || etat.etape === 'envoi'

  const retour = () => {
    if (occupe) return
    if (location.key === 'default') navigate('/', { replace: true, direction: 'back' })
    else navigate(-1)
  }

  const envoyer = async (paquets, depart, cumul) => {
    let ajoutees = cumul.ajoutees
    for (let i = depart; i < paquets.length; i += 1) {
      setEtat({ etape: 'envoi', paquets, fait: i, ...cumul, ajoutees })
      try {
        const r = await importerPaquet(paquets[i])
        ajoutees += typeof r?.ajoutees === 'number' ? r.ajoutees : 0
      } catch (err) {
        const message = texteErreur(err, 'Un paquet n\'a pas pu être envoyé.')
        setEtat({ etape: 'echec', paquets, fait: i, ...cumul, ajoutees, message })
        return
      }
    }
    setEtat({ etape: 'fini', bilan: bilanImport({ recues: cumul.recues, ajoutees, ignorees: cumul.ignorees }) })
  }

  const choisir = async (event) => {
    const fichiers = [...(event.target.files ?? [])].filter((f) => estFichierAudio(f.name))
    event.target.value = ''
    if (fichiers.length === 0) {
      setEtat({ etape: 'choix', remarque: 'Aucun fichier Streaming_History_Audio dans ta sélection.' })
      return
    }
    setEtat({ etape: 'lecture' })
    const listes = []
    let ignorees = 0
    let illisibles = 0
    for (const fichier of fichiers) {
      const lu = lireFichierExport(await fichier.text())
      if (!lu) { illisibles += 1; continue }
      listes.push(lu.ecoutes)
      ignorees += lu.ignorees
    }
    const ecoutes = fusionnerEcoutes(listes)
    if (ecoutes.length === 0) {
      setEtat({ etape: 'choix', remarque: 'Ces fichiers ne contiennent aucune écoute de titre.' })
      return
    }
    const paquets = decouper(ecoutes)
    await envoyer(paquets, 0, { recues: ecoutes.length, ignorees, illisibles, ajoutees: 0 })
  }

  const ouvrir = () => champ.current?.click()

  return (
    <>
      <EnTete titre="Importer" onBack={retour} />
      <Page>
        <Boite
          component="input"
          ref={champ}
          type="file"
          accept=".json,application/json"
          multiple
          onChange={choisir}
          sx={{ display: 'none' }}
        />

        {etat.etape === 'choix' && (
          <>
            <Bloc titre="Ton historique complet">
              <Texte variant="secondaire" sx={{ color: 'muted' }}>
                Spotify ne donne que tes 50 dernières écoutes. Son export rend toutes les autres, depuis la création de ton compte.
              </Texte>
              <Boite component="ol" sx={{ m: 0, pl: space[24], display: 'flex', flexDirection: 'column', gap: space[4] }}>
                {ETAPES.map((e) => (
                  <Texte key={e} component="li" variant="secondaire" sx={{ color: 'muted' }}>{e}</Texte>
                ))}
              </Boite>
              <Texte variant="secondaire" sx={{ color: 'muted' }}>
                Les fichiers sont lus sur ton téléphone. Seuls le titre, l'heure et la durée d'écoute sont enregistrés.
              </Texte>
            </Bloc>
            {etat.remarque && (
              <Texte variant="secondaire" sx={{ fontWeight: 600, px: space[4] }}>{etat.remarque}</Texte>
            )}
            <Bouton niveau="page" pleineLargeur onClick={ouvrir}>Choisir les fichiers</Bouton>
          </>
        )}

        {etat.etape === 'lecture' && (
          <Bloc titre="Lecture des fichiers">
            <BarreProgression valeur={0} label="Lecture des fichiers" />
          </Bloc>
        )}

        {(etat.etape === 'envoi' || etat.etape === 'echec') && (
          <Bloc titre={etat.etape === 'envoi' ? 'Envoi en cours' : 'Envoi interrompu'}>
            <BarreProgression valeur={etat.fait} max={etat.paquets.length} label="Envoi des écoutes" />
            <Texte variant="secondaire" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>
              {`Paquet ${Math.min(etat.fait + 1, etat.paquets.length)} sur ${etat.paquets.length}, ${compter(etat.recues, 'écoute')} en tout.`}
            </Texte>
            {etat.etape === 'envoi' ? (
              <Texte variant="secondaire" sx={{ color: 'muted' }}>Garde Meloflow ouvert jusqu'à la fin.</Texte>
            ) : (
              <>
                <Texte variant="secondaire" sx={{ fontWeight: 600 }}>
                  {etat.message} Reprends là où l'envoi s'est arrêté.
                </Texte>
                <Bouton
                  pleineLargeur
                  onClick={() => envoyer(etat.paquets, etat.fait, {
                    recues: etat.recues, ignorees: etat.ignorees, illisibles: etat.illisibles, ajoutees: etat.ajoutees,
                  })}
                >
                  Reprendre l'envoi
                </Bouton>
              </>
            )}
          </Bloc>
        )}

        {etat.etape === 'fini' && (
          <Bloc titre="Import terminé">
            <Texte variant="secondaire" sx={{ color: 'muted' }}>{etat.bilan}</Texte>
            <Bouton pleineLargeur onClick={() => navigate('/', { replace: true, direction: 'back' })}>Revenir à l'accueil</Bouton>
          </Bloc>
        )}
      </Page>
    </>
  )
}

export default Import
