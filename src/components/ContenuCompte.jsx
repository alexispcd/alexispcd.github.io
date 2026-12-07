import { useState } from 'react'
import { Box, Typography } from '@mui/material'
import supabase from '../lib/supabase'
import { DUREES } from '../lib/durees'
import { initialeDe } from '../lib/compteCtx'
import { border, radius, size, space, textStyles } from '../styles/tokens'
import Carte from '../ui/Carte'
import ControleSegmente from '../ui/ControleSegmente'
import LigneSaisie from '../ui/LigneSaisie'
import Bouton from '../ui/Bouton'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import BarreAttente from '../ui/BarreAttente'
import { useAction } from '../ui/useAction'

const THEMES = [
  { valeur: 'auto', libelle: 'Automatique' },
  { valeur: 'light', libelle: 'Clair' },
  { valeur: 'dark', libelle: 'Sombre' },
]
const PRESSIONS = [
  { valeur: 'fond', libelle: 'Fond seul' },
  { valeur: 'agrandit', libelle: 'Agrandit' },
]
const RETOURS = [
  { valeur: 'sobre', libelle: 'Sobre' },
  { valeur: 'ressort', libelle: 'Ressort' },
]

// Filet line entre deux réglages de la carte Apparence, comme sur la planche.
const SEPARE = { borderTop: `${border.filet} solid`, borderColor: 'line', pt: space[12] }

// La carte d'attente annule l'écart de la colonne : son propre écart s'ouvre et se
// replie avec elle.
const ATTENTE_SX = { mb: `-${space[12]}`, '& .MuiCollapse-wrapperInner': { pb: space[12] } }

const Reglage = ({ libelle, legende, options, valeur, onChange, separe = false }) => (
  <>
    <Typography variant="corps" component="span" sx={separe ? SEPARE : undefined}>{libelle}</Typography>
    <ControleSegmente label={libelle} options={options} valeur={valeur} onChange={onChange} />
    {legende && <Typography variant="legende" sx={{ color: 'muted' }}>{legende}</Typography>}
  </>
)

/**
 * Contenu de la page Compte, commun au Cairn, à Repas et à Tâches (à poser dans une
 * `Page`) : initiale et e-mail, Apparence (Thème, Pression, Retour en place), lignes
 * propres à l'app (`lignes` : [{ id, libelle, onClick }]), « Se déconnecter » avec
 * confirmation, puis le nom de l'app et sa version. `apresDeconnexion` est appelé
 * quand la déconnexion a abouti.
 */
const ContenuCompte = ({ user, apparence, lignes = [], nomApp, apresDeconnexion }) => {
  const [confirmation, setConfirmation] = useState(false)
  const deconnexion = useAction({
    attente: 'Déconnexion',
    duree: DUREES.actionCourte,
    echec: 'La déconnexion n\'a pas abouti. Réessaie.',
  })

  // Hors ligne, signOut échoue sans retirer la session : on reste connecté et le
  // Message le dit.
  const seDeconnecter = async () => {
    const { ok } = await deconnexion.lancer(async () => {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    })
    if (ok) apresDeconnexion?.()
  }

  return (
    <>
      <BarreAttente place="carte" {...deconnexion.barre} sx={ATTENTE_SX} />

      <Carte sx={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}>
        <Box
          aria-hidden="true"
          sx={{
            ...textStyles['corps-fort'],
            fontWeight: 700,
            width: size.cible, height: size.cible, flexShrink: 0, borderRadius: radius.pill,
            bgcolor: 'chip', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          {initialeDe(user)}
        </Box>
        <Typography variant="corps-fort" noWrap sx={{ minWidth: 0 }}>{user?.email ?? ''}</Typography>
      </Carte>

      <Typography variant="etiquette" component="h2" sx={{ color: 'muted', px: space[4], mt: space[4] }}>
        Apparence
      </Typography>
      <Carte sx={{ gap: space[12] }}>
        <Reglage libelle="Thème" options={THEMES} valeur={apparence.theme} onChange={apparence.setTheme} />
        <Reglage
          separe
          libelle="Pression"
          options={PRESSIONS}
          valeur={apparence.pression}
          onChange={apparence.setPression}
          legende="Quand tu touches un bouton : le fond s'assombrit, ou il grandit aussi un peu."
        />
        <Reglage
          separe
          libelle="Retour en place"
          options={RETOURS}
          valeur={apparence.retour}
          onChange={apparence.setRetour}
          legende="Au relâchement : retour net, ou petit rebond. « Réduire les animations » de l'iPhone passe avant."
        />
      </Carte>

      {lignes.length > 0 && (
        <Carte sansMarge>
          {lignes.map((l) => (
            <LigneSaisie key={l.id} type="choix" libelle={l.libelle} onClick={l.onClick} />
          ))}
        </Carte>
      )}

      <Bouton variante="chip" niveau="page" pleineLargeur onClick={() => setConfirmation(true)}>
        Se déconnecter
      </Bouton>
      <Typography variant="legende" sx={{ color: 'muted', textAlign: 'center' }}>
        {`${nomApp} ${__APP_VERSION__}`}
      </Typography>

      <FeuilleFlottante
        ouverte={confirmation}
        onFermer={() => setConfirmation(false)}
        titre="Pour revenir, il faudra ton e-mail et le code reçu. Les données gardées sur ce téléphone seront effacées."
        lignes={[{ libelle: 'Se déconnecter', onClick: seDeconnecter }]}
        fermerLibelle="Annuler"
      />
    </>
  )
}

export default ContenuCompte
