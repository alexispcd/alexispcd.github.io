// Icônes au trait du Design System : viewBox 24, trait 2, extrémités arrondies,
// couleur héritée du texte. Décoratives par défaut (aria-hidden) ; avec `titre`,
// elles deviennent une image nommée.

const Trait = ({ taille = 24, titre, children, ...rest }) => (
  <svg
    width={taille}
    height={taille}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    focusable="false"
    {...(titre ? { role: 'img', 'aria-label': titre } : { 'aria-hidden': true })}
    {...rest}
  >
    {children}
  </svg>
)

export const ChevronRetour = (props) => (
  <Trait {...props}><polyline points="15 6 9 12 15 18" /></Trait>
)

export const ChevronDroit = (props) => (
  <Trait {...props}><polyline points="9 6 15 12 9 18" /></Trait>
)

export const ChevronBas = (props) => (
  <Trait {...props}><polyline points="6 9 12 15 18 9" /></Trait>
)

export const ChevronHaut = (props) => (
  <Trait {...props}><polyline points="6 15 12 9 18 15" /></Trait>
)

export const TroisPoints = (props) => (
  <Trait {...props} stroke="none">
    <circle cx="5" cy="12" r="1.6" fill="currentColor" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    <circle cx="19" cy="12" r="1.6" fill="currentColor" />
  </Trait>
)

export const Montre = (props) => (
  <Trait {...props}>
    <rect x="7" y="6" width="10" height="12" rx="3" />
    <path d="M9 6V3h6v3M9 18v3h6v-3" />
  </Trait>
)

export const Croix = (props) => (
  <Trait {...props}>
    <line x1="6" y1="6" x2="18" y2="18" />
    <line x1="18" y1="6" x2="6" y2="18" />
  </Trait>
)

export const Partager = (props) => (
  <Trait {...props}>
    <path d="M12 3v12" />
    <polyline points="8 7 12 3 16 7" />
    <path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2" />
  </Trait>
)

// Coche : absente des fiches LigneSaisie et Compteur ; tracé repris de la planche
// TrainingV2 du canevas (bloc de zone fait).
export const Coche = (props) => (
  <Trait {...props}><polyline points="4 12 9 17 20 6" /></Trait>
)

// Moins et plus : tracés de la fiche Compteur.
export const Moins = (props) => (
  <Trait {...props}><line x1="6" y1="12" x2="18" y2="12" /></Trait>
)

export const Plus = (props) => (
  <Trait {...props}>
    <line x1="12" y1="6" x2="12" y2="18" />
    <line x1="6" y1="12" x2="18" y2="12" />
  </Trait>
)

// Alerte : phrase qui dit comment corriger, sous un élément fautif (planche RenfoModifier).
export const Alerte = (props) => (
  <Trait {...props}>
    <circle cx="12" cy="12" r="9" />
    <line x1="12" y1="7.5" x2="12" y2="13" />
    <line x1="12" y1="16.5" x2="12" y2="16.6" />
  </Trait>
)

// Épingle : tâche posée sur un jour fixe (Tâches).
export const Epingle = (props) => (
  <Trait {...props}>
    <line x1="12" y1="17" x2="12" y2="22" />
    <path d="M5 17h14v-1.8a2 2 0 0 0-1.1-1.8l-1.8-.9A2 2 0 0 1 15 10.8V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2Z" />
  </Trait>
)

// Envoyer : flèche vers le haut, au bout d'un champ d'une ligne.
export const Envoyer = (props) => (
  <Trait {...props}>
    <line x1="12" y1="19" x2="12" y2="5" />
    <polyline points="6 11 12 5 18 11" />
  </Trait>
)

// Cloche : rappel à une heure précise.
export const Cloche = (props) => (
  <Trait {...props}>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </Trait>
)

// Calendrier : onglet Menus de Repas.
export const Calendrier = (props) => (
  <Trait {...props}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </Trait>
)

// Liste : onglet Courses de Repas.
export const Liste = (props) => (
  <Trait {...props}><path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1" /></Trait>
)

// Bol : onglet Plats de Repas.
export const Bol = (props) => (
  <Trait {...props}>
    <path d="M3 11h18a9 9 0 0 1-18 0z" />
    <path d="M9 7V4M15 7V4" />
  </Trait>
)

// Flocon : congélateur de Repas.
export const Flocon = (props) => (
  <Trait {...props}><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" /></Trait>
)

// Loupe : champ de recherche.
export const Loupe = (props) => (
  <Trait {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </Trait>
)

// Lien externe : ouvrir dans une autre app (recette Jow).
export const LienExterne = (props) => (
  <Trait {...props}>
    <path d="M14 4h6v6M20 4l-9 9" />
    <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </Trait>
)

// Crayon : modifier (bulle du balayage d'un article de Repas).
export const Crayon = (props) => (
  <Trait {...props}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="M13.5 6.5l4 4" />
  </Trait>
)

// Corbeille : supprimer (bulle du balayage d'un article de Repas).
export const Corbeille = (props) => (
  <Trait {...props}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Trait>
)

/** Étoile (favori) ; `pleine` : remplie de la couleur du texte. */
export const Etoile = ({ pleine = false, ...props }) => (
  <Trait {...props} fill={pleine ? 'currentColor' : 'none'}>
    <polygon points="12 3.5 14.6 8.9 20.5 9.6 16.1 13.6 17.3 19.5 12 16.6 6.7 19.5 7.9 13.6 3.5 9.6 9.4 8.9" />
  </Trait>
)

/** Étincelles : génération par l'IA (fiche d'un article). */
export const Etincelles = (props) => (
  <Trait {...props}>
    <path d="M10 4l1.6 4.4L16 10l-4.4 1.6L10 16l-1.6-4.4L4 10l4.4-1.6z" />
    <path d="M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z" />
  </Trait>
)

/** Ma position (Côtes). */
export const Position = (props) => (
  <Trait {...props}>
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    <line x1="12" y1="2" x2="12" y2="5" />
    <line x1="12" y1="19" x2="12" y2="22" />
    <line x1="2" y1="12" x2="5" y2="12" />
    <line x1="19" y1="12" x2="22" y2="12" />
  </Trait>
)

/** Haltère (exercice Renfo sans photo). */
export const Haltere = (props) => (
  <Trait {...props}>
    <line x1="8" y1="12" x2="16" y2="12" />
    <rect x="4" y="8" width="4" height="8" rx="1" />
    <rect x="16" y="8" width="4" height="8" rx="1" />
    <line x1="2" y1="12" x2="4" y2="12" /><line x1="20" y1="12" x2="22" y2="12" />
  </Trait>
)

// Onglets de Meloflow (choix d'Alexis du 19 décembre 2026) : Onde pour Playlists,
// Disque pour Titres, Courbe pour Stats.
export const Onde = (props) => (
  <Trait {...props}><path d="M3 12h1M7 8v8M11 5v14M15 9v6M19 7v10" /></Trait>
)

export const Disque = (props) => (
  <Trait {...props}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M12 3a9 9 0 0 1 9 9" />
  </Trait>
)

export const Courbe = (props) => (
  <Trait {...props}><path d="M3 17l5-6 4 3 4-7 5 5" /><path d="M3 21h18" /></Trait>
)

// Roue crantée : onglet Réglages de Meloflow (choix d'Alexis du 19 décembre 2026).
export const RoueCrantee = (props) => (
  <Trait {...props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Trait>
)

// Moments de Meloflow (onglet Playlists).
export const Lune = (props) => (
  <Trait {...props}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></Trait>
)

export const SoleilLevant = (props) => (
  <Trait {...props}>
    <circle cx="12" cy="14" r="4" />
    <path d="M12 4v3M4 14H2M22 14h-2M5.6 7.6l1.5 1.5M18.4 7.6l-1.5 1.5M3 20h18" />
  </Trait>
)

export const Voiture = (props) => (
  <Trait {...props}><path d="M5 16V11l2-5h10l2 5v5" /><path d="M3 16h18v2H3z" /></Trait>
)

export const Verre = (props) => (
  <Trait {...props}><path d="M7 3h10l-1 8a4 4 0 0 1-8 0z" /><path d="M12 15v6M8 21h8" /></Trait>
)

export const Casque = (props) => (
  <Trait {...props}>
    <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
    <rect x="3" y="14" width="4" height="6" rx="1.5" />
    <rect x="17" y="14" width="4" height="6" rx="1.5" />
  </Trait>
)

export const Pluie = (props) => (
  <Trait {...props}>
    <path d="M7 15a4 4 0 0 1 .5-8A5.5 5.5 0 0 1 18 8.5a3.5 3.5 0 0 1-.5 6.5z" />
    <path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3" />
  </Trait>
)

export const Maison = (props) => (
  <Trait {...props}><path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-5h4v5" /></Trait>
)
