import CarteSysteme from '../components/CarteSysteme'

/** Échec de lecture des titres, avec « Réessayer », comme les autres échecs de chargement. */
const EchecTitres = ({ onReessayer }) => (
  <CarteSysteme
    titre="Impossible de charger tes titres"
    phrase="Les données n'ont pas pu être chargées."
    bouton="Réessayer"
    onClick={onReessayer}
  />
)

export default EchecTitres
