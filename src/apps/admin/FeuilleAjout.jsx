import { useState } from 'react'
import { Box, InputBase, Typography } from '@mui/material'
import { border, radius, size, space, textStyles } from '../../styles/tokens'
import FeuilleFlottante from '../../ui/FeuilleFlottante'
import LigneSaisie from '../../ui/LigneSaisie'
import Bouton from '../../ui/Bouton'
import Apparition from '../../ui/Apparition'
import { assignableModules } from '../registry'
import { emailValide } from './comptes'

const filetHaut = { borderTop: `${border.filet} solid`, borderColor: 'line' }

// Champ « E-mail » : même dessin que la connexion (AuthGate).
const champSx = {
  bgcolor: 'chip',
  borderRadius: radius.inner,
  minHeight: size.ligne,
  py: space[8],
  px: space[14],
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  gap: space[2],
  cursor: 'text',
  textAlign: 'left',
}

/**
 * Ajout d'un compte, en FeuilleFlottante : e-mail, modules à cocher (aucun au départ),
 * « Inviter ». La saisie est tenue par le parent : elle reste si l'invitation échoue.
 * « Inviter » n'est jamais désactivé (règle 52) : touché avec une adresse invalide, il
 * fait apparaître « Saisis une adresse e-mail valide. » au-dessus de lui.
 * - saisie : { email, modules } ; onSaisie(saisie) ; onInviter ; onFermer.
 */
const FeuilleAjout = ({ ouverte, saisie, onSaisie, onInviter, onFermer }) => {
  const valide = emailValide(saisie.email)
  // Raison montrée après un essai, jusqu'à ce que l'adresse devienne valide.
  const [essai, setEssai] = useState(false)
  const basculer = (id) => onSaisie({
    ...saisie,
    modules: saisie.modules.includes(id) ? saisie.modules.filter((m) => m !== id) : [...saisie.modules, id],
  })
  const inviter = () => {
    if (valide) {
      setEssai(false)
      onInviter()
    } else setEssai(true)
  }

  return (
    <FeuilleFlottante ouverte={ouverte} onFermer={() => { setEssai(false); onFermer() }} libelleAria="Ajouter un compte" fermerLibelle="Annuler">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[12], p: space[16], textAlign: 'left' }}>
        <Typography component="h2" sx={{ ...textStyles['titre-barre'], fontWeight: 700 }}>Ajouter un compte</Typography>
        <Box component="label" sx={champSx}>
          <Typography variant="etiquette" component="span" sx={{ color: 'muted' }}>E-mail</Typography>
          <InputBase
            type="email"
            value={saisie.email}
            onChange={(e) => onSaisie({ ...saisie, email: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && inviter()}
            placeholder="nom@e-mail.fr"
            inputProps={{ autoComplete: 'off', autoCapitalize: 'none', autoCorrect: 'off', inputMode: 'email', spellCheck: false }}
            sx={{
              color: 'ink',
              '& input': { ...textStyles.bouton, p: 0, height: 'auto' },
              '& input::placeholder': { color: 'var(--muted)', opacity: 1, fontWeight: 400 },
            }}
          />
        </Box>
        <Typography variant="secondaire" sx={{ color: 'muted' }}>La personne reçoit un e-mail pour se connecter.</Typography>
      </Box>

      <Box sx={{ ...filetHaut, flexShrink: 0 }}>
        <Typography variant="etiquette" component="h3" sx={{ display: 'block', color: 'muted', px: space[16], pt: space[12], pb: space[4] }}>
          Modules
        </Typography>
        {assignableModules().map((m) => (
          <LigneSaisie
            key={m.id}
            type="cocher"
            libelle={m.name}
            coche={saisie.modules.includes(m.id)}
            onClick={() => basculer(m.id)}
          />
        ))}
      </Box>

      <Box sx={{ ...filetHaut, p: space[16], flexShrink: 0 }}>
        <Apparition ouvert={essai && !valide} sx={{ pb: space[8] }}>
          <Typography variant="secondaire" sx={{ display: 'block', color: 'muted', textAlign: 'center' }}>
            Saisis une adresse e-mail valide.
          </Typography>
        </Apparition>
        <Bouton pleineLargeur onClick={inviter}>Inviter</Bouton>
      </Box>
    </FeuilleFlottante>
  )
}

export default FeuilleAjout
