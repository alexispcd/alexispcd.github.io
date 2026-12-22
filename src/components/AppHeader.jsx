import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { keyframes } from '@emotion/react'
import { useLocation } from 'react-router-dom'
import BoutonIcone from '../ui/BoutonIcone'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import Pastille from '../ui/Pastille'
import { ChevronRetour, TroisPoints } from '../ui/Icones'
import { radius, space } from '../styles/tokens'
import { EASE } from '../styles/motion'
import { OMBRE_FLOTTANTE } from '../ui/barreFlottante'
import { HAUT_BARRE, HAUTEUR_BARRE_HAUT, MARGE_BARRE_HAUT } from '../ui/barreHaut'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'

// Hauteur de la barre du haut sous l'inset haut de l'iPhone (16 px d'écart, boutons
// de 44 px). Lue par les éléments fixes qui se posent sous elle (feuilles, loader).
export const HEADER_HEIGHT = HAUTEUR_BARRE_HAUT
// Bas de la barre depuis le haut de l'écran, inset compris : marge haute des pages.
export { HAUT_BARRE }

// Capsules pleines (choix d'Alexis du 14 décembre 2026 : pas de transparence) : `chip`
// en sombre, `surface` en clair, pour se détacher du fond comme des cartes ; ombre et
// contour `line` comme la BarreBas.
const sombre = (t) => t.palette.mode === 'dark'
const CAPSULE = {
  bgcolor: (t) => (sombre(t) ? t.palette.chip : t.palette.background.paper),
  boxShadow: `${OMBRE_FLOTTANTE}, inset 0 0 0 1px var(--line)`,
  borderRadius: radius.pill,
  pointerEvents: 'auto',
}
// Disque de l'initiale dans la capsule de droite : un cran plus foncé que la capsule.
const DISQUE = (t) => (sombre(t) ? t.palette.bar : t.palette.chip)
// Capsule du titre (choix C du 14 décembre 2026) : elle apparaît avec un ressort une
// fois le grand titre presque effacé, le texte en fondu ; elle repart sans rebond.
const RESSORT_CAPSULE = 'cubic-bezier(0.34, 1.56, 0.64, 1)'
// Changement de titre avec la capsule à l'écran (onglets de Repas) : l'ancien part
// d'un côté, le nouveau arrive de l'autre, et la capsule prend sa nouvelle largeur.
const DUREE_TITRE = 280
const arrive = (sens) => keyframes({
  from: { opacity: 0, transform: `translateX(${14 * sens}px)` },
  to: { opacity: 1, transform: 'none' },
})
const part = (sens) => keyframes({
  from: { opacity: 1, transform: 'none' },
  to: { opacity: 0, transform: `translateX(${-14 * sens}px)` },
})
const SANS_ANIM = { '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }
const animCapsule = (visible) => ({
  opacity: visible ? 1 : 0,
  transform: visible ? 'translateX(-50%) scale(1)' : 'translateX(-50%) scale(0.6)',
  transition: visible
    ? `transform 440ms ${RESSORT_CAPSULE}, opacity 160ms linear`
    : `transform 220ms ${EASE}, opacity 160ms linear`,
  ...SANS_ANIM,
})
// Fondu seul : un flou animé coûte cher sur iPhone.
const animTexte = (visible) => ({
  opacity: visible ? 1 : 0,
  transition: `opacity 220ms ${EASE} ${visible ? 70 : 0}ms`,
  ...SANS_ANIM,
})
// Trois points de la capsule de droite (choix E3) : toujours montés, ils se replient
// en largeur et en fondu quand la page n'a pas d'actions, et la capsule suit.
const animPoints = (visible) => ({
  width: visible ? '44px' : 0,
  opacity: visible ? 1 : 0,
  transform: visible ? 'scale(1)' : 'scale(0.6)',
  overflow: 'hidden',
  flexShrink: 0,
  transition: `width 320ms ${EASE}, opacity 150ms linear, transform 220ms ${EASE}`,
  ...SANS_ANIM,
})

/**
 * Barre du haut des pages de module (lot « header C », 14 décembre 2026) : aucun fond,
 * le contenu défile dessous et sous l'heure. Boutons flottants en capsules pleines,
 * à 16 px sous l'inset haut :
 * - à gauche, le rond retour (onBack, label « Retour ») ;
 * - au centre de l'écran, le titre dans une capsule, seulement quand `titreVisible` est
 *   faux (le grand titre de la page est entièrement sorti de l'écran, ou la page n'en a
 *   pas) ; sa largeur s'arrête avant le plus large des deux côtés ;
 * - à droite, une capsule avec la pastille facultative (« 2 / 9 » de l'assistant), les
 *   trois points s'il y a des actions, puis le bouton à l'initiale du compte.
 * Props : titre, actions ([{ label, onClick, disabled }] dans une FeuilleFlottante,
 * titreActions son titre), pastille, compte ({ initiale, onClick }), onBack,
 * titreVisible, feuilleDouce (Tâches), sensTitre (1 ou -1 : côté d'où arrive un nouveau
 * titre quand la capsule est à l'écran), titrePrincipal (page sans grand titre : le titre
 * de la capsule est le h1). La feuille se ferme au changement de route.
 */
const AppHeader = ({ titre, actions = [], titreActions, pastille, compte, onBack, titreVisible = false, feuilleDouce = false, sensTitre = 1, titrePrincipal = false, sx = {} }) => {
  const [ouverte, setOuverte] = useState(false)

  // AppHeader n'est jamais démonté : ajustement pendant le rendu plutôt qu'un effet,
  // pas de rendu intermédiaire avec la feuille ouverte sur la nouvelle page.
  const { pathname } = useLocation()
  const [cheminFeuille, setCheminFeuille] = useState(pathname)
  if (cheminFeuille !== pathname) {
    setCheminFeuille(pathname)
    setOuverte(false)
  }

  const aDesActions = actions.length > 0
  const capsuleTitre = Boolean(titre) && !titreVisible

  // Titre qui change pendant que la capsule est à l'écran : l'ancien reste le temps
  // de partir. Ajusté au rendu, retiré par un minuteur.
  const [titreVu, setTitreVu] = useState(titre)
  const [sortant, setSortant] = useState(null)
  if (titre !== titreVu) {
    setTitreVu(titre)
    setSortant(capsuleTitre && titreVu ? { texte: titreVu, sens: sensTitre, cle: `${titreVu}>${titre}` } : null)
  }
  useEffect(() => {
    if (!sortant) return undefined
    const t = setTimeout(() => setSortant(null), DUREE_TITRE)
    return () => clearTimeout(t)
  }, [sortant])

  // Largeur du texte, mesurée sur une copie invisible : la capsule glisse d'une
  // largeur à l'autre. offsetWidth arrondit à l'entier le plus proche (78,1 px donne
  // 78) : un pixel de plus, sinon le texte déborde d'une fraction et se coupe en « … ».
  // getBoundingClientRect suivrait l'échelle animée de la capsule.
  const refMesure = useRef(null)
  const [largeurTitre, setLargeurTitre] = useState(null)
  useLayoutEffect(() => {
    const el = refMesure.current
    if (!el) return undefined
    const mesurer = () => setLargeurTitre(el.offsetWidth + 1)
    mesurer()
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(el)
    return () => observateur.disconnect()
  }, [titre])

  // Largeur du plus large des deux côtés : la capsule du titre, centrée sur l'écran,
  // garde le même écart des deux côtés.
  const refGauche = useRef(null)
  const refDroite = useRef(null)
  const [cote, setCote] = useState(44)
  useLayoutEffect(() => {
    // Lue une fois la taille posée : pendant que les trois points se replient, la
    // capsule change de largeur à chaque image, et un rendu par image saccadait.
    let minuteur = 0
    const mesurer = () => setCote(Math.max(refGauche.current?.offsetWidth ?? 0, refDroite.current?.offsetWidth ?? 0))
    const plusTard = () => {
      clearTimeout(minuteur)
      minuteur = setTimeout(mesurer, 360)
    }
    mesurer()
    const observateur = new ResizeObserver(plusTard)
    if (refGauche.current) observateur.observe(refGauche.current)
    if (refDroite.current) observateur.observe(refDroite.current)
    return () => {
      clearTimeout(minuteur)
      observateur.disconnect()
    }
  }, [])

  return (
    <Boite sx={{
      position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: space[8],
      height: '44px', mt: `${MARGE_BARRE_HAUT}px`, px: space[16], boxSizing: 'content-box',
      pointerEvents: 'none',
      // Les largeurs animées (trois points, capsule du titre) ne recalculent que la barre.
      contain: 'layout',
      ...sx,
    }}>
      <Boite ref={refGauche} sx={{ display: 'flex', flexShrink: 0, minWidth: '44px' }}>
        {onBack && (
          <BoutonIcone label="Retour" onClick={onBack} sx={CAPSULE}>
            <ChevronRetour taille={22} />
          </BoutonIcone>
        )}
      </Boite>

      {/* Titre en capsule, centré sur l'écran, coupé avant le plus large des côtés. */}
      {titre && (
        <Boite
          aria-hidden={!capsuleTitre}
          sx={{
            ...CAPSULE, ...animCapsule(capsuleTitre),
            pointerEvents: 'none',
            position: 'absolute', bottom: 0, left: '50%',
            height: '44px', px: space[16], minWidth: 0, boxSizing: 'border-box',
            maxWidth: `calc(100% - 2 * (${space[16]} + ${cote}px + ${space[8]}))`,
            display: 'flex', alignItems: 'center',
          }}
        >
          <Boite sx={{
            ...animTexte(capsuleTitre),
            position: 'relative', height: '100%', display: 'flex', alignItems: 'center',
            width: largeurTitre == null ? 'auto' : `${largeurTitre}px`, maxWidth: '100%',
            transition: `${animTexte(capsuleTitre).transition}, width ${DUREE_TITRE}ms ${EASE}`,
            '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
          }}>
            <Texte
              key={titre}
              variant="titre-barre" component={titrePrincipal ? 'h1' : 'span'} noWrap
              sx={{
                display: 'block', minWidth: 0,
                // Pendant que la capsule s'élargit, le texte est coupé net, pas de « … ».
                ...(sortant && { textOverflow: 'clip', animation: `${arrive(sortant.sens)} ${DUREE_TITRE}ms ${EASE} both` }),
                '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
              }}
            >
              {titre}
            </Texte>
            {sortant && (
              <Texte
                key={sortant.cle}
                variant="titre-barre" component="span" noWrap aria-hidden
                sx={{
                  position: 'absolute', left: 0, top: '50%', mt: '-0.65em', maxWidth: '100%',
                  animation: `${part(sortant.sens)} ${DUREE_TITRE}ms ${EASE} both`,
                  '@media (prefers-reduced-motion: reduce)': { display: 'none' },
                }}
              >
                {sortant.texte}
              </Texte>
            )}
            {/* Copie invisible, sans limite de largeur : la largeur naturelle du titre. */}
            <Texte ref={refMesure} variant="titre-barre" component="span" aria-hidden sx={{ position: 'absolute', visibility: 'hidden', whiteSpace: 'nowrap', pointerEvents: 'none', left: 0, top: 0 }}>
              {titre}
            </Texte>
          </Boite>
        </Boite>
      )}

      <Boite ref={refDroite} sx={{ display: 'flex', flexShrink: 0, minWidth: '44px', justifyContent: 'flex-end' }}>
        {(aDesActions || pastille || compte) && (
          <Boite sx={{ ...CAPSULE, display: 'flex', alignItems: 'center', height: '44px', pl: pastille ? space[4] : 0 }}>
            {pastille && <Pastille variante="contour">{pastille}</Pastille>}
            <Boite aria-hidden={!aDesActions} inert={!aDesActions} sx={animPoints(aDesActions)}>
              <BoutonIcone label="Actions" onClick={() => setOuverte(true)}>
                <TroisPoints taille={22} />
              </BoutonIcone>
            </Boite>
            {compte && (
              <BoutonIcone compte label="Mon compte" onClick={compte.onClick} sx={{ bgcolor: 'transparent' }}>
                <Boite component="span" sx={{ width: '36px', height: '36px', borderRadius: radius.pill, bgcolor: DISQUE, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {compte.initiale}
                </Boite>
              </BoutonIcone>
            )}
          </Boite>
        )}
      </Boite>

      <FeuilleFlottante
        douce={feuilleDouce}
        ouverte={ouverte && aDesActions}
        onFermer={() => setOuverte(false)}
        titre={titreActions || undefined}
        lignes={actions.map((a) => ({ libelle: a.label, onClick: a.onClick, disabled: a.disabled }))}
      />
    </Boite>
  )
}

export default AppHeader
