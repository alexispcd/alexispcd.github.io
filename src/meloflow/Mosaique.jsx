import { radius } from '../styles/tokens'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'
import ImagePochette from './ImagePochette'
import { lignesPochette } from './playlist'

/**
 * Pochette d'une playlist du mois : mosaïque de 4 pochettes d'album (une seule
 * en plein s'il y en a moins), le mois et l'année en bas à gauche, comme la
 * pochette posée sur Spotify (pochette.js). `lignes` remplace le mois (mood).
 */
const Mosaique = ({ images = [], mois, lignes, taille = 72 }) => {
  const quatre = images.length >= 4
  const [nom, annee] = lignes ?? (mois ? lignesPochette(mois) : ['', ''])
  const texte = taille >= 64
  return (
    <Boite sx={{
      width: `${taille}px`, height: `${taille}px`, flexShrink: 0, borderRadius: radius.small, overflow: 'hidden',
      position: 'relative', bgcolor: 'chip', display: 'grid', gridTemplateColumns: quatre ? '1fr 1fr' : '1fr',
    }}>
      {(quatre ? images.slice(0, 4) : images.slice(0, 1)).map((src, i) => (
        <ImagePochette key={`${src}-${i}`} src={src}
          sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', minWidth: 0, minHeight: 0 }} />
      ))}
      {texte && (mois || lignes) && images.length > 0 && (
        // Blanc fixe sur les pochettes, quel que soit le thème (comme sur Spotify).
        <Texte aria-hidden sx={{
          position: 'absolute', left: '6px', right: '6px', bottom: '5px', color: '#fff', fontWeight: 800,
          fontSize: `${Math.round(taille * 0.15)}px`, lineHeight: 1.05, textShadow: '0 1px 6px rgba(0,0,0,0.55)',
        }}>
          {nom}<br />{annee}
        </Texte>
      )}
    </Boite>
  )
}

export default Mosaique
