import { useState } from 'react'
import { border, size, space } from '../styles/tokens'
import { appuiLigne, focusContourInterieur } from '../ui/appui'
import Appuyable from '../ui/Appuyable'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import PastilleACocher from '../ui/PastilleACocher'
import { Coche, Plus } from '../ui/Icones'
import { useMessage } from '../ui/useMessage'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'

const pastilleSx = { height: '36px', px: space[12] }

const ligneSx = {
  width: '100%', minHeight: size.ligne, px: space[16], gap: space[12],
  justifyContent: 'space-between', textAlign: 'left', flexShrink: 0,
  borderTop: `${border.filet} solid`, borderColor: 'line',
  ...appuiLigne,
  ...focusContourInterieur,
}

/** Rond à cocher d'une ligne de la feuille : vide, ou plein avec une coche. */
const Rond = ({ coche }) => (
  <Boite
    component="span"
    sx={{
      width: '22px', height: '22px', borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
      border: `2px solid`, borderColor: coche ? 'ink' : 'line', bgcolor: coche ? 'ink' : 'transparent', color: 'on-ink',
    }}
  >
    {coche && <Coche taille={14} />}
  </Boite>
)

/**
 * Choix de moods, moments ou genres (fiche d'un titre et créateur, maquette
 * validée le 18 décembre 2026) : seules les valeurs choisies sont en pastilles,
 * suivies d'un « + ». Toucher une pastille ou le « + » ouvre une feuille avec
 * toute la liste à cocher.
 * - options : [{ id, nom }] ; choisis : ids ; onChange(ids).
 * - max : nombre au plus (message au-delà), sans limite si absent.
 * - vide : texte discret quand rien n'est choisi (« Tous » dans le créateur).
 */
const ChoixCriteres = ({ titre, options, choisis, onChange, max, vide }) => {
  const { afficher } = useMessage()
  const [ouverte, setOuverte] = useState(false)
  const noms = new Map(options.map((o) => [o.id, o.nom]))

  const basculer = (id) => {
    if (choisis.includes(id)) {
      onChange(choisis.filter((x) => x !== id))
      return
    }
    if (max && choisis.length >= max) {
      afficher(`${max} ${titre.toLowerCase()} au plus.`)
      return
    }
    onChange([...choisis, id])
  }

  const ouvrir = () => setOuverte(true)

  return (
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
      <Texte variant="corps-fort">{titre}</Texte>
      <Boite sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space[8] }}>
        {choisis.map((id) => (
          <PastilleACocher key={id} choisie onClick={ouvrir} sx={pastilleSx}>{noms.get(id) ?? id}</PastilleACocher>
        ))}
        {choisis.length === 0 && vide && <Texte variant="secondaire" sx={{ color: 'muted', pr: space[4] }}>{vide}</Texte>}
        <PastilleACocher onClick={ouvrir} aria-label={`Choisir les ${titre.toLowerCase()}`} sx={{ ...pastilleSx, width: '36px', px: 0 }}>
          <Plus taille={16} />
        </PastilleACocher>
      </Boite>

      <FeuilleFlottante ouverte={ouverte} onFermer={() => setOuverte(false)} titre={max ? `${titre}, ${max} au plus` : titre}>
        {options.map((o) => {
          const coche = choisis.includes(o.id)
          return (
            <Appuyable key={o.id} role="checkbox" aria-checked={coche} onClick={() => basculer(o.id)} sx={ligneSx}>
              <Texte variant="corps" component="span">{o.nom}</Texte>
              <Rond coche={coche} />
            </Appuyable>
          )
        })}
      </FeuilleFlottante>
    </Boite>
  )
}

export default ChoixCriteres
