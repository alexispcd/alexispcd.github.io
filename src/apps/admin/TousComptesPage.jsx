import { Box } from '@mui/material'
import { HEADER_HEIGHT } from '../../components/AppHeader'
import PageEchecChargement from '../../components/PageEchecChargement'
import { useAppCtx } from '../../lib/context'
import { DUREES } from '../../lib/durees'
import Page from '../../ui/Page'
import Carte from '../../ui/Carte'
import BarreAttente from '../../ui/BarreAttente'
import { useFinAttente } from '../../ui/useFinAttente'
import { useComptes } from './magasin'
import { tousLesComptes } from './comptes'
import { useGestionComptes } from './useGestionComptes'
import LigneCompte from './LigneCompte'

/** « Tous les comptes » : le tien d'abord, puis par e-mail ; même fiche que la liste. */
const TousComptesPage = () => {
  const { user } = useAppCtx()
  const moi = user?.id
  const { status, comptes, reessayer } = useComptes()
  const attente = useFinAttente(status === 'loading')
  const gestion = useGestionComptes(comptes)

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

  return (
    <Page>
      {gestion.attentes}
      <Carte sansMarge>
        {tousLesComptes(comptes, moi).map((c) => (
          <LigneCompte key={c.id} compte={c} moi={moi} disabled={gestion.occupe} onClick={() => gestion.ouvrirFiche(c.id)} />
        ))}
      </Carte>
      {gestion.feuilles}
    </Page>
  )
}

export default TousComptesPage
