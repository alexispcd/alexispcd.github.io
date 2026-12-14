import { useState } from 'react'
import { HAUT_BARRE } from '../../components/AppHeader'
import PageEchecChargement from '../../components/PageEchecChargement'
import { useAppCtx } from '../../lib/context'
import { DUREES } from '../../lib/durees'
import { SPACE_BAS, size, space } from '../../styles/tokens'
import Page from '../../ui/Page'
import Bouton from '../../ui/Bouton'
import BarreAttente from '../../ui/BarreAttente'
import { Plus } from '../../ui/Icones'
import { useFinAttente } from '../../ui/useFinAttente'
import { useComptes } from './magasin'
import { rechercher } from './comptes'
import { useGestionComptes } from './useGestionComptes'
import TableauComptes from './TableauComptes'
import ChampRecherche from './ChampRecherche'
import Boite from '../../ui/Boite'
import Texte from '../../ui/Texte'

/**
 * Administration en une page (variante A du 12 décembre) : recherche, « N comptes »,
 * tableau E-mail, État, Connexion (du plus récemment connecté au plus ancien), et
 * « Ajouter un compte » flottant en bas. Toucher une ligne ouvre la fiche du compte.
 */
const AdminPage = () => {
  const { user } = useAppCtx()
  const moi = user?.id
  const { status, comptes, reessayer } = useComptes()
  const attente = useFinAttente(status === 'loading')
  const [recherche, setRecherche] = useState('')
  const gestion = useGestionComptes(comptes)

  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" phrase="Chargement des comptes" duree={DUREES.chargementPage} {...attente} />
      </Boite>
    )
  }

  if (status === 'error') {
    return <PageEchecChargement titre="Impossible de charger les comptes" onReessayer={reessayer} />
  }

  const affiches = rechercher(comptes, recherche)
  const n = comptes.length

  return (
    // Le bas de page laisse la place du bouton flottant.
    <Page sx={{ pb: `calc(${SPACE_BAS} + ${size.ligne} + ${space[24]})` }}>
      {gestion.attentes}

      <ChampRecherche valeur={recherche} onChange={setRecherche} />

      <Texte variant="etiquette" component="h2" sx={{ color: 'muted', px: space[4], mt: space[4] }}>
        {n > 1 ? `${n} comptes` : `${n} compte`}
      </Texte>

      {affiches.length > 0 ? (
        <TableauComptes comptes={affiches} moi={moi} disabled={gestion.occupe} onOuvrir={gestion.ouvrirFiche} />
      ) : (
        <Texte variant="secondaire" sx={{ color: 'muted', textAlign: 'center', py: space[16] }}>
          Aucun compte ne correspond.
        </Texte>
      )}

      <Boite data-sans-cascade sx={{ position: 'fixed', zIndex: 1100, left: space[16], right: space[16], bottom: SPACE_BAS }}>
        <Bouton pleineLargeur niveau="page" onClick={gestion.ouvrirAjout} sx={{ gap: space[8] }}>
          <Plus taille={20} />
          Ajouter un compte
        </Bouton>
      </Boite>

      {gestion.feuilles}
    </Page>
  )
}

export default AdminPage
