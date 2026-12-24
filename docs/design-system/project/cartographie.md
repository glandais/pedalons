# Cartes et tracés

Les couleurs et les contrôles des cartes interactives et des vignettes. Source : `docs/BRANDING.md`
§3.7, §3.8 et §7.6.

## Couleurs d'un tracé

La couleur d'un tracé suit le **ton du fond de carte**, pas le thème de l'interface : « clair »
(Route, Gravel, OSM, IGN, SCAN 25, Michelin) ou « sombre » (Route sombre, satellites). Un satellite
est sombre en plein jour, et la carte claire reste claire en thème sombre. Chaque ton a sa palette
(`map-*`, `route-palette-*`, `slope-*`), et **chaque tracé est dessiné sur un liseré opaque**
(`map-casing`, blanc en ton clair, presque noir en ton sombre), à opacité 1 : plus aucun tracé n'est
translucide.

| Rôle | Jeton | Trait |
|---|---|---|
| Tracé seul, proposition retenue | `map-track` | 6 px, liseré 2 px ; 8 px quand il est sélectionné parmi plusieurs |
| Carte de tous les parcours | `map-track-mass`, `map-track-hover` | 1 à 4 px selon le zoom ; survol en couches au-dessus |
| Origine d'une retouche, propositions non retenues | `map-track-muted` | 4 px en tiretés |
| Portion modifiée d'une retouche | `map-track-changed` | 8 px, dessinée au-dessus de tout |
| Ligne fantôme d'un glissement | `map-track-ghost` | 3 px en tiretés |
| Tronçon en ligne droite du planificateur | `map-track` | largeur du tracé, en tiretés |
| Montées (couche « Cols et montées » de la légende, décochée par défaut) | `map-climb`, `map-climb-selected` | 16 px, liseré 1,5 px, sous le tracé ; 20 px pour la montée ouverte |
| Marqueurs | `map-start`, `map-end`, `map-cursor` | disque cerné du liseré |

- **Pente** : dégradé continu (OKLab) entre les repères `slope-0` (0 %) à `slope-18` (18 % et plus),
  le même que celui du mode « Difficulté » (pente équivalente) ; tout le tracé se
  colore, plats et descentes compris, une descente tournant vers `map-wind-tail` (plein à −3 %).
  `slope-neutral` ne dit que l'inconnu : sans altitude, sans vent connu. Même règle pour la carte et
  le profil.
- **Revêtement** : `map-surface-*`, dont la nuance suit le ton. **Trait plein = asphalte, tireté = le
  reste.** Asphalte presque noir (gris clair sur fond sombre), dégradé gris bleuté ; gravier, terre et
  sentier en bruns de plus en plus foncés, inconnu mauve, tous tiretés ; hors réseau teal. Quand le
  trafic à attendre est connu, l'asphalte prend la couleur des cartes routières : faible gris (blanc sur
  fond sombre), modéré jaune, soutenu orange, dense rouge (`contracts/map-colors.yaml`).
- **Vent** : `map-wind-head` (orange), `map-wind-cross` (gris), `map-wind-tail` (teal) ; un tronçon
  sans vent connu prend `slope-neutral`, jamais du gris. Toujours une légende en mots
  (« Dos 32 km · Travers 18 km · Face 40 km »).
- **Plusieurs parcours** : `route-palette-1` à `route-palette-7`, dans l'ordre ; **au-delà de 7, on
  reboucle, un tour sur deux en tiretés**. La pastille d'une fiche (barre de couleur) reprend le tracé de la carte, liseré
  et tireté compris.
- **Qui prend quel ton** : la carte et ses échantillons (pastille, panneau « Légende ») suivent le
  **fond** ; le profil altimétrique, l'échelle qui le surmonte et la répartition du revêtement suivent
  le **thème**.
- **Légende, une seule, trois emplois** : le panneau ouvert par le bouton « Légende » de la carte
  (la rampe du mode et ses repères en mots, ou un échantillon par revêtement, et les crédits des
  données) ; l'échelle au-dessus du profil (la rampe, un curseur au point survolé, aucune valeur
  écrite) en Pente, Météo et Difficulté ; la répartition du revêtement sur une page de détail, jamais en
  plein écran. Sur une carte de plusieurs parcours, le panneau commence par une ligne par tracé :
  case de visibilité, échantillon, nom, distance ; en Météo et en Difficulté, l'échantillon est la rampe du mode, ou
  `slope-neutral` sans prévision. Panneau fermé à l'arrivée, sauf au site, à la souris, sur une
  carte de plusieurs parcours.
- **Ordre des couches** : ombrage du relief, puis liseré des montées (`map-climb`), puis liseré, puis tracé, puis chevrons de sens, puis
  marqueurs.
- Point de parcours : pastille de sa famille, anneau blanc de 2 px, pictogramme foncé sur un disque
  clair (jaune, orange, teal, vert), blanc sinon.

## Vignette de parcours

Carré strict 80 / 120 / 160 px, `radius-md`, bordure `border`, image en 2× ; **une image par
thème** (fond cartographique clair ou sombre) ; tracé d'un parcours en rouge ; pas de marqueurs.
Chargement : même carré en `surface-hover`, `IconRoute` 24 px en `text-dimmed`. Sans vignette :
rien.

## Contrôles d'une carte

La même zone sur toutes les cartes : recherche en haut à gauche, caméra (zoom, nord, localiser,
plein écran) en colonne haut gauche, affichage (fond, légende et traces) en colonne haut droite, outils de la
tâche en barre en bas au centre, échelle et crédit sur la ligne du bas. 36 px à la souris, 44 px au
doigt, `radius-md`, jamais plus de cinq boutons par colonne ; chaque icône a un nom accessible.
Dans l'app, en plein écran : « Légende » au-dessus de « Calques » en bas à droite, et un tiroir
« Profil » en bas (un parcours, celui en évidence d'une sortie, ou tout un voyage), replié à l'arrivée sur sa poignée et l'interrupteur de mode.
Sa carte encastrée ne garde qu'« Agrandir ».
L'app n'affiche jamais la position de la personne sur une carte.

## Annonces

**Un secteur, jamais un point** : la position est floutée à ~1 km. Une carte d'annonce dessine une
zone ; le texte dit « Secteur {lieu} », sans épingle.
