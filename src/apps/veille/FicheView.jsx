import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { texteErreur } from '../../lib/reseau'
import { useMessage } from '../../ui/useMessage'
import Boite from '../../ui/Boite'
import Bouton from '../../ui/Bouton'
import Carte from '../../ui/Carte'
import Champ from '../../ui/Champ'
import Pastille from '../../ui/Pastille'
import Texte from '../../ui/Texte'
import { radius, space } from '../../styles/tokens'

const Titre = ({ children, droite }) => (
  <Boite sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: space[12] }}>
    <Texte variant="etiquette" component="h3" sx={{ color: 'muted' }}>{children}</Texte>
    {droite}
  </Boite>
)

const Bloc = ({ titre, droite, children }) => (
  <Carte sx={{ gap: space[8] }}>
    <Titre droite={droite}>{titre}</Titre>
    {children}
  </Carte>
)

const ETATS = { saving: 'Enregistrement…', saved: 'Enregistrée', failed: 'Pas enregistrée' }

/**
 * Fiche d'un article : résumé, points clés, thèmes et note perso, envoyée 1 s après la
 * frappe, ou tout de suite en quittant la page. Un échec le dit et propose de réessayer ;
 * page déjà quittée, il part en Message.
 * - onUpdateNote(note) : promesse, qui lève si l'envoi échoue.
 */
const FicheView = ({ article, onUpdateNote }) => {
  const { afficher } = useMessage()
  const [note, setNote] = useState(article.note || '')
  const [saveStatus, setSaveStatus] = useState('idle') // 'idle' | 'saving' | 'saved' | 'failed'
  const timerRef = useRef(null)
  const effacement = useRef(null)
  const aEnvoyer = useRef(null) // note pas encore enregistrée, null sinon
  const quittee = useRef(false)

  const envoyer = async () => {
    clearTimeout(timerRef.current)
    const val = aEnvoyer.current
    if (val === null) return
    aEnvoyer.current = null
    try {
      await onUpdateNote(val)
    } catch (err) {
      const phrase = texteErreur(err, "Ta note n'a pas pu être enregistrée.")
      if (quittee.current) { afficher(phrase); return }
      // Une frappe plus récente attend déjà : elle partira avec tout le texte.
      if (aEnvoyer.current !== null) return
      aEnvoyer.current = val
      setSaveStatus('failed')
      return
    }
    if (quittee.current || aEnvoyer.current !== null) return
    setSaveStatus('saved')
    effacement.current = setTimeout(() => setSaveStatus('idle'), 2000)
  }

  const handleNoteChange = (e) => {
    const val = e.target.value
    setNote(val)
    aEnvoyer.current = val
    setSaveStatus('saving')
    clearTimeout(effacement.current)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(envoyer, 1000)
  }

  const reessayer = () => {
    setSaveStatus('saving')
    envoyer()
  }

  // Page quittée : la note en attente part tout de suite.
  const quitter = useEffectEvent(() => {
    quittee.current = true
    clearTimeout(effacement.current)
    envoyer()
  })
  useEffect(() => {
    quittee.current = false
    return () => quitter()
  }, [])

  const etat = ETATS[saveStatus]

  return (
    <>
      <Bloc titre="Résumé">
        <Texte variant="corps" sx={{ lineHeight: 1.6 }}>{article.summary}</Texte>
      </Bloc>

      <Bloc titre="Points clés">
        <Boite component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: space[8] }}>
          {article.key_points?.map((point, i) => (
            <Boite component="li" key={i} sx={{ display: 'flex', gap: space[12], alignItems: 'flex-start' }}>
              <Texte variant="corps-fort" sx={{ width: '16px', flexShrink: 0, color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{i + 1}</Texte>
              <Texte variant="corps">{point}</Texte>
            </Boite>
          ))}
        </Boite>
      </Bloc>

      {article.tags?.length > 0 && (
        <Bloc titre="Thèmes">
          <Boite sx={{ display: 'flex', flexWrap: 'wrap', gap: space[8] }}>
            {article.tags.map((tag) => <Pastille key={tag} variante="contour">{tag}</Pastille>)}
          </Boite>
        </Bloc>
      )}

      <Bloc titre="Ma note" droite={etat && <Texte variant="legende" sx={{ color: 'muted' }} aria-live="polite">{etat}</Texte>}>
        <Champ
          multiline
          minRows={2}
          maxRows={6}
          placeholder="Ajouter une note personnelle"
          value={note}
          onChange={handleNoteChange}
          inputProps={{ 'aria-label': 'Ma note' }}
          sx={{ bgcolor: 'chip', borderRadius: radius.inner, px: space[12], py: space[8], width: '100%' }}
        />
        {saveStatus === 'failed' && <Bouton variante="chip" pleineLargeur onClick={reessayer}>Réessayer</Bouton>}
      </Bloc>
    </>
  )
}

export default FicheView
