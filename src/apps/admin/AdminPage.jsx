import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Box, Typography } from '@mui/material'
import { HEADER_HEIGHT } from '../../components/AppHeader'
import PageEchecChargement from '../../components/PageEchecChargement'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import { useAppCtx } from '../../lib/context'
import { DUREES } from '../../lib/durees'
import { space } from '../../styles/tokens'
import Page from '../../ui/Page'
import Carte from '../../ui/Carte'
import Bouton from '../../ui/Bouton'
import BarreAttente from '../../ui/BarreAttente'
import { useFinAttente } from '../../ui/useFinAttente'
import { useComptes } from './magasin'
import { recemmentConnectes, rechercher } from './comptes'
import { useGestionComptes } from './useGestionComptes'
import LigneCompte from './LigneCompte'
import ChampRecherche from './ChampRecherche'

/**
 * Administration, liste « chercher d'abord » (vue 11, liste C) : « Ajouter » dans la
 * barre du haut, champ de recherche, « Récemment connectés » (3 au plus) et « Voir
 * tous les comptes ». Une recherche remplace les récents par tous les comptes qui
 * correspondent.
 */
const AdminPage = () => {
  const { user, setHeaderActions } = useAppCtx()
  const moi = user?.id
  const navigate = useAppNavigate()
  const location = useLocation()
  const { status, comptes, reessayer } = useComptes()
  const attente = useFinAttente(status === 'loading')
  const [recherche, setRecherche] = useState('')
  const gestion = useGestionComptes(comptes)
  const { ouvrirAjout, occupe } = gestion
  const pret = status === 'ready' && !attente.visible

  useEffect(() => {
    setHeaderActions([], null, {
      bouton: pret ? { libelle: 'Ajouter', onClick: ouvrirAjout } : null,
    })
    return () => setHeaderActions([])
  }, [setHeaderActions, pret, ouvrirAjout])

  if (attente.visible) {
    return (
      <Box sx={{ height: '100%', pt: `${HEADER_HEIGHT}px` }}>
        <BarreAttente place="page" phrase="Chargement des comptes" duree={DUREES.chargementPage} {...attente} />
      </Box>
    )
  }

  if (status === 'error') {
    return <PageEchecChargement titre="Impossible de charger les comptes" onReessayer={reessayer} />
  }

  const cherche = recherche.trim() !== ''
  const affiches = cherche ? rechercher(comptes, moi, recherche) : recemmentConnectes(comptes)

  const voirTous = () => navigate('/admin/comptes', {
    direction: 'forward',
    state: { retour: '/admin', retourEtat: location.state ?? undefined },
  })

  return (
    <Page>
      {gestion.attentes}

      <ChampRecherche valeur={recherche} onChange={setRecherche} />

      {!cherche && affiches.length > 0 && (
        <Typography variant="etiquette" component="h2" sx={{ color: 'muted', px: space[4], mt: space[4] }}>
          Récemment connectés
        </Typography>
      )}

      {affiches.length > 0 && (
        <Carte sansMarge>
          {affiches.map((c) => (
            <LigneCompte key={c.id} compte={c} moi={moi} disabled={occupe} onClick={() => gestion.ouvrirFiche(c.id)} />
          ))}
        </Carte>
      )}

      {cherche && affiches.length === 0 && (
        <Typography variant="secondaire" sx={{ color: 'muted', textAlign: 'center', py: space[16] }}>
          Aucun compte ne correspond.
        </Typography>
      )}

      {!cherche && (
        <Bouton variante="chip" niveau="page" pleineLargeur onClick={voirTous}>
          {`Voir tous les comptes (${comptes.length})`}
        </Bouton>
      )}

      {gestion.feuilles}
    </Page>
  )
}

export default AdminPage
