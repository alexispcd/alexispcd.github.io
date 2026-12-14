import { useState } from 'react'
import { radius, space, textStyles } from '../styles/tokens'
import { DOUX, DURATION, avecRetour, transition, transitionDouce } from '../styles/motion'
import BoutonIcone from '../ui/BoutonIcone'
import BarreAttente from '../ui/BarreAttente'
import { Envoyer, Epingle } from '../ui/Icones'
import { useAction } from '../ui/useAction'
import { ajouterTache } from './donnees'
import Boite from '../ui/Boite'
import Champ from '../ui/Champ'

// Ajout : l'IA lit la phrase (jour, heure, priorité, effort) avant la réponse, 15 s au plus.
const DUREE_AJOUT = 3500

/**
 * Champ d'une ligne en bas d'un jour : on écrit la tâche comme on la dirait
 * (« appeler le garage demain 9h, urgent »), la flèche l'envoie. Sans jour dans la
 * phrase, elle va sur ce jour-ci, déplaçable ; l'épingle la fixe sur ce jour.
 * La réponse (« Ajoutée pour jeudi 3 décembre, rappel à 9h. ») part en Message.
 */
const SaisieJour = ({ jour, nomJour, premiere, onAjoutee }) => {
  const [texte, setTexte] = useState('')
  const [fixe, setFixe] = useState(false)
  const [actif, setActif] = useState(false)
  const ajout = useAction({
    duree: DUREE_AJOUT,
    succes: (reponse) => reponse?.message ?? null,
    echec: "La tâche n'a pas pu être ajoutée. Réessaie.",
  })
  const vide = texte.trim() === ''

  const envoyer = async () => {
    if (vide || ajout.enCours) return
    const { ok } = await ajout.lancer(() => ajouterTache({ texte: texte.trim(), jour, fixe }))
    if (ok) {
      setTexte('')
      setFixe(false)
      onAjoutee()
    }
  }

  const options = actif || !vide
  return (
    <Boite data-flip={`saisie-${jour}`} sx={{ borderTop: premiere ? 'none' : '1px solid', borderColor: 'line' }}>
      {/* Au repos, une ligne basse ; à la saisie elle s'agrandit et les boutons s'ouvrent. */}
      <Boite sx={{
        display: 'flex', alignItems: 'center', minHeight: options ? '52px' : '36px',
        pl: space[16], pr: space[4], gap: space[4],
        transition: transitionDouce('min-height', options ? DOUX.ouverture : DOUX.fermeture),
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}>
        <Champ
          value={texte}
          onChange={(e) => setTexte(e.target.value.slice(0, 500))}
          onFocus={() => setActif(true)}
          onBlur={() => setActif(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              envoyer()
            }
          }}
          placeholder="Ajouter une tâche"
          readOnly={ajout.enCours}
          inputProps={{ enterKeyHint: 'send', 'aria-label': `Ajouter une tâche, ${nomJour}` }}
          sx={{ ...textStyles.corps, fontSize: '16px', flex: 1, minWidth: 0 }}
        />
        {/* Toujours montés : largeur, hauteur et opacité glissent ; inertes une fois repliés. */}
        <Boite
          inert={!options}
          aria-hidden={!options}
          sx={{
            display: 'flex', alignItems: 'center', gap: space[4], flexShrink: 0, overflow: 'hidden',
            width: options ? '92px' : 0, height: options ? '44px' : 0, opacity: options ? 1 : 0,
            transition: transitionDouce(['width', 'height'], options ? DOUX.ouverture : DOUX.fermeture)
              + `, ${transitionDouce('opacity', DOUX.fondu)}`,
            '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
          }}
        >
          <BoutonIcone
            label={fixe ? `Ne plus fixer sur ${nomJour}` : `Fixer sur ${nomJour}`}
            aria-pressed={fixe}
            // Garde le focus dans le champ : le clavier ne se ferme pas.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setFixe((f) => !f)}
            disabled={ajout.enCours}
            sx={{ color: fixe ? 'ink' : 'muted', transition: avecRetour(transition('color', DURATION.fade)) }}
          >
            <Epingle taille={20} fill={fixe ? 'currentColor' : 'none'} />
          </BoutonIcone>
          <BoutonIcone
            label="Envoyer"
            onMouseDown={(e) => e.preventDefault()}
            onClick={envoyer}
            disabled={vide || ajout.enCours}
          >
            <Boite component="span" sx={{
              width: '32px', height: '32px', borderRadius: radius.pill,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              bgcolor: vide ? 'chip' : 'ink', color: vide ? 'muted' : 'on-ink',
              transition: transition(['background-color', 'color'], DURATION.fade),
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
            }}>
              <Envoyer taille={18} />
            </Boite>
          </BoutonIcone>
        </Boite>
      </Boite>
      <BarreAttente place="section" {...ajout.barre} sx={{ mx: space[16], mb: ajout.barre.visible ? space[8] : 0 }} />
    </Boite>
  )
}

export default SaisieJour
