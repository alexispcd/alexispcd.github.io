import { useState, useEffect, useRef } from 'react'
import Boite from '../../ui/Boite'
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

/** Fiche d'un article : résumé, points clés, thèmes et note perso (enregistrée 1 s après la frappe). */
const FicheView = ({ article, onUpdateNote }) => {
  const [note, setNote] = useState(article.note || '')
  const [saveStatus, setSaveStatus] = useState('idle') // 'idle' | 'saving' | 'saved'
  const timerRef = useRef(null)

  const handleNoteChange = (e) => {
    const val = e.target.value
    setNote(val)
    setSaveStatus('saving')
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      await onUpdateNote(val)
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
    }, 1000)
  }

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const etat = saveStatus === 'saving' ? 'Enregistrement…' : saveStatus === 'saved' ? 'Enregistrée' : null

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
      </Bloc>
    </>
  )
}

export default FicheView
