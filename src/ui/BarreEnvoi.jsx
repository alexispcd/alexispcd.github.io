import { useId } from 'react'
import BarreAttente from './BarreAttente'
import BarreBas from './BarreBas'
import Bouton from './Bouton'
import { useManque } from './useManque'

/**
 * BarreBas d'un envoi : une action secondaire facultative, puis le bouton principal,
 * toujours actif (voir useManque) : touché trop tôt, il montre la raison dans la
 * pastille de la barre.
 * - raison : ce qui manque ou ce qu'on attend, ou null ; champ : id du champ à remplir
 *   (la raison s'écrit alors sous lui, avec ManqueChamp ou LigneSaisie) ;
 *   cle : étape en cours, la pastille repart cachée quand elle change.
 * - attente : props d'une BarreAttente à la place des boutons, tant que `attente.visible`.
 * - secondaire : { libelle, onClick } ; onEnvoyer ; children : le libellé du bouton.
 */
const BarreEnvoi = ({ raison, champ, cle, attente, secondaire, onEnvoyer, children }) => {
  const id = useId()
  const { phrase, tenter } = useManque(raison, cle)
  const enAttente = Boolean(attente?.visible)

  return (
    <BarreBas phrase={enAttente ? null : phrase} phraseId={id}>
      {enAttente
        ? <BarreAttente place="barre" {...attente} sx={{ flex: 1, minWidth: 0 }} />
        : (
          <>
            {secondaire && (
              <Bouton variante="chip" onClick={secondaire.onClick} sx={{ flex: 1, minWidth: 0 }}>{secondaire.libelle}</Bouton>
            )}
            <Bouton
              onClick={() => tenter(onEnvoyer, champ)}
              aria-describedby={phrase ? id : undefined}
              sx={{ flex: secondaire ? 2 : 1, minWidth: 0 }}
            >
              {children}
            </Bouton>
          </>
        )}
    </BarreBas>
  )
}

export default BarreEnvoi
