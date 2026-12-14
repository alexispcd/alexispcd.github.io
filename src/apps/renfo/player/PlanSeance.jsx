import { useEffect, useRef } from 'react'
import { Box, ButtonBase, Typography } from '@mui/material'
import { EXERCISE_INDEX } from '../../../../supabase/functions/_shared/strength/catalog.ts'
import { border, space } from '../../../styles/tokens'
import FeuilleFlottante from '../../../ui/FeuilleFlottante'
import { ChevronDroit } from '../../../ui/Icones'
import Pastille from '../../../ui/Pastille'
import { ligneBouton } from '../compose/ligne'
import { exercicesDuBloc, ligneDose, rangSuperset, titreBloc } from '../session/seance'
import { etatBlocs } from './position'
import { focusStep } from './sequence'

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`

/**
 * Plan de la séance (FeuilleFlottante usage Plan, ancrée en haut et en bas, la liste
 * défile) : « Plan de la séance », « Corps complet · ≈ 63 min », puis chaque bloc avec
 * son état (« Fait », « Tour 2 / 4 », « 4 tours ») et tous ses exercices avec leur dose.
 * Bloc fait en muted ; dans le bloc en cours, l'exercice joué en gras avec la pastille
 * « En cours », ceux déjà faits du tour en muted. Le bloc en cours est en haut de la
 * liste à l'ouverture. Toucher un exercice ouvre sa fiche (onFiche(dose, block, index)).
 */
const PlanSeance = ({ ouverte, onFermer, titre, minutes, content, steps, cursor, fin, bandsUsed, onFiche }) => {
  const blocks = Array.isArray(content?.blocks) ? content.blocks : []
  const etats = etatBlocs(steps, cursor, fin)
  const focus = fin ? null : focusStep(steps, cursor)

  // Le bloc en cours défile en haut une fois par ouverture.
  const defile = useRef(false)
  useEffect(() => {
    if (!ouverte) defile.current = false
  }, [ouverte])
  const refEnCours = (el) => {
    if (!el || defile.current) return
    defile.current = true
    el.scrollIntoView({ block: 'start' })
  }

  return (
    <FeuilleFlottante ouverte={ouverte} onFermer={onFermer} libelleAria="Plan de la séance" ancree>
      <Box sx={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[2], px: space[16], pt: space[16], pb: space[12] }}>
          <Typography component="h2" variant="titre-barre" sx={{ fontWeight: 700 }}>Plan de la séance</Typography>
          <Typography variant="secondaire" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>
            {minutes != null ? `${titre} · ≈ ${minutes} min` : titre}
          </Typography>
        </Box>
        {blocks.map((block, i) => {
          const rang = rangSuperset(content, i)
          const etat = etats[i] ?? (block.type === 'superset' ? pluriel(block.rounds ?? 1, 'tour') : '')
          const enCours = focus?.blockIndex === i
          const fait = etats[i] === 'Fait'
          const exercices = exercicesDuBloc(block)
          const courant = enCours ? exercices.findIndex((d) => d.slug === focus.slug) : -1
          return (
            <Box
              key={i}
              ref={enCours ? refEnCours : undefined}
              sx={{
                display: 'flex', flexDirection: 'column', borderTop: `${border.filet} solid`, borderColor: 'line',
                pt: space[12], pb: space[8], scrollMarginTop: space[8],
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: space[8], px: space[16], pb: space[4] }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: space[12], minWidth: 0 }}>
                  <Typography variant="corps-fort" component="span" sx={{ width: '14px', flexShrink: 0, color: 'muted', fontVariantNumeric: 'tabular-nums' }}>
                    {rang ?? ''}
                  </Typography>
                  <Typography variant="corps-fort" component="h3" sx={{ color: fait ? 'muted' : 'ink' }}>{titreBloc(block)}</Typography>
                </Box>
                {etat && (
                  <Typography
                    variant="secondaire"
                    component="span"
                    sx={{ color: enCours ? 'ink' : 'muted', fontWeight: enCours ? 600 : 400, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {etat}
                  </Typography>
                )}
              </Box>
              {exercices.map((dose, j) => {
                const nom = EXERCISE_INDEX[dose.slug]?.name ?? dose.slug
                const joue = j === courant
                const passe = fait || (enCours && j < courant)
                return (
                  <ButtonBase
                    key={`${dose.slug}-${j}`}
                    aria-label={`Ouvrir la fiche : ${nom}`}
                    onClick={() => onFiche(dose, block, i)}
                    sx={{ ...ligneBouton, gap: space[8], minHeight: '44px', py: space[4], pl: `calc(${space[16]} + 26px)`, pr: space[16], color: passe ? 'muted' : 'ink' }}
                  >
                    <Box sx={{ display: 'flex', flexDirection: 'column', flex: '1 1 0', minWidth: 0 }}>
                      <Typography variant="corps" component="span" sx={{ fontWeight: joue ? 700 : 400 }}>{nom}</Typography>
                      <Typography variant="legende" component="span" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>
                        {ligneDose(dose, bandsUsed, block)}
                      </Typography>
                    </Box>
                    {joue && <Pastille variante="enCours">En cours</Pastille>}
                    <Box component="span" sx={{ display: 'flex', flexShrink: 0, color: 'muted' }}><ChevronDroit taille={14} /></Box>
                  </ButtonBase>
                )
              })}
            </Box>
          )
        })}
      </Box>
    </FeuilleFlottante>
  )
}

export default PlanSeance
