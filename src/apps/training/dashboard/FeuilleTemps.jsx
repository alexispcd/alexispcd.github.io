import { useEffect, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { space, textStyles } from '../../../styles/tokens'
import FeuilleFlottante from '../../../ui/FeuilleFlottante'
import RouesDuree from '../../../ui/RouesDuree'
import BarreAttente from '../../../ui/BarreAttente'
import { DUREES } from '../../../lib/durees'
import { activitesDuJourDeCourse } from '../../../lib/training'
import { todayISO } from '../constants'
import { chercherDansSource, sousTitreTemps, tempsPropose } from './tempsCourse'

/**
 * « Saisir mon temps » (lot T4) : FeuilleFlottante usage réglage, « Mon temps », la
 * course en sous-titre, RouesDuree préremplies à l'ouverture (temps saisi, sinon
 * activité de la source le jour de la course, sinon objectif) et leur provenance,
 * ligne « Enregistrer », second bloc « Annuler ».
 * - plan : le plan passé ; onEnregistrer(secondes) : appelé seul, la feuille se ferme.
 */
const FeuilleTemps = ({ ouverte, plan, onFermer, onEnregistrer }) => {
  const [etat, setEtat] = useState({ recherche: false, secondes: 0, legende: null })

  // Ouverture : temps proposé tout de suite (ajustement au rendu), puis recherche dans
  // la source s'il le faut (effet en chaîne de promesses).
  const [ouverteAvant, setOuverteAvant] = useState(false)
  if (ouverte !== ouverteAvant) {
    setOuverteAvant(ouverte)
    if (ouverte && plan) {
      setEtat({ recherche: chercherDansSource(plan, todayISO()), ...tempsPropose(plan) })
    }
  }

  const planId = plan?.id
  const rechercher = ouverte && etat.recherche
  useEffect(() => {
    if (!rechercher || !planId) return undefined
    let actif = true
    activitesDuJourDeCourse(planId)
      .then((res) => {
        if (actif) setEtat((e) => ({ ...e, recherche: false, ...tempsPropose(plan, res?.candidates) }))
      })
      .catch((err) => {
        // Source absente, expirée ou en échec : l'objectif reste proposé, sans message.
        console.error('[FeuilleTemps] recherche :', err)
        if (actif) setEtat((e) => ({ ...e, recherche: false }))
      })
    return () => { actif = false }
  }, [rechercher, planId, plan])

  if (!plan) return null

  return (
    <FeuilleFlottante
      ouverte={ouverte}
      onFermer={onFermer}
      libelleAria="Mon temps"
      fermerLibelle="Annuler"
      lignes={[{
        libelle: 'Enregistrer',
        disabled: etat.recherche || !(etat.secondes > 0),
        onClick: () => onEnregistrer(etat.secondes),
      }]}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[14], p: space[16], textAlign: 'left' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[2] }}>
          <Typography component="h2" sx={{ ...textStyles['titre-barre'], fontWeight: 700 }}>Mon temps</Typography>
          <Typography variant="secondaire" sx={{ color: 'muted' }}>{sousTitreTemps(plan)}</Typography>
        </Box>
        {etat.recherche
          ? (
            <BarreAttente
              place="section"
              phrase="Recherche de ta course"
              duree={DUREES.rechercheActivites}
              visible
            />
          )
          : (
            <>
              <RouesDuree
                sansCarte
                libelle="Mon temps"
                secondes={etat.secondes}
                onChange={(secondes) => setEtat((e) => ({ ...e, secondes }))}
              />
              {etat.legende && (
                <Typography variant="legende" sx={{ color: 'muted' }}>{etat.legende}</Typography>
              )}
            </>
          )}
      </Box>
    </FeuilleFlottante>
  )
}

export default FeuilleTemps
