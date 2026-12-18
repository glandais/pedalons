# Une seule légende des tracés, site et app

> **Archivé le 18 décembre 2026.** Exécuté, recette close le 11 décembre 2026 — `WEB-281` à `WEB-285`, `MOB-222` à `MOB-224`.

Plan du 2026-12-07, arbitré le même jour sur maquette (§2) ; l'avancement est dans le ledger. Maquette interactive :
https://claude.ai/artifact/6GSgsn6YBQfLjaWLQ65Str (parcours, vent et groupes inventés, couleurs de
`contracts/map-colors.yaml`). Ledger `WEB-281` à `WEB-285`, `MOB-222` à `MOB-224`.

## 1. Constat

Lecture du code des 6 et 7 décembre 2026, sans passage à l'écran.

- **La pente, mode par défaut, n'a de légende nulle part**, et le bleu « hors montée » n'est expliqué
  nulle part. Le vent et la difficulté en ont une (`WindMapLegend`, `RideWindMapLegend`), le
  revêtement la sienne, qui sert aussi de statistique (`RouteSurfaceSummary`, `RouteSurfaceSection`),
  la retouche une troisième dans l'app (`_Legend`) et aucune au site.
- **Pente et Difficulté partagent leur rampe depuis le 2026-12-06, pas leur source** : la pente lit les
  montées détectées (`getPointClimbGradient`, `climbGradeAt`), la difficulté la pente lissée
  (`smoothedGrades`).
- **L'infobulle du profil diffère** : plusieurs lignes au site (dont « Montée (2/5) » et
  « Partie (1/3) »), une seule dans l'app, où le revêtement remplace la pente. Aucune ne dit la pente
  équivalente.
- **App, sortie à plusieurs parcours en Météo** : les autres parcours gardent leur couleur ; en ton
  clair, les couleurs 2 et 3 de `multiTrack` sont exactement le vent de face et le vent de dos. Le
  site les passe déjà en bleu neutre (`windTraceLines`), contre ce que dit `WEB-178`.

## 2. Décisions

### La légende : un composant, trois emplois

| Emploi | Contenu | Ton | Où |
|---|---|---|---|
| **Panneau**, derrière un bouton de la carte | La légende complète du mode actif, et les cases des groupes ou des étapes | Fond de carte | Toutes les cartes du site ; plein écran seulement dans l'app |
| **Échelle**, au-dessus du graphe | La rampe et ses repères, avec un curseur qui suit le point survolé ; pas de valeur écrite, l'infobulle la donne | Thème, comme le graphe | Pente, Météo, Difficulté ; rien en Revêtement |
| **Répartition du revêtement** | Barre, pourcentages, crédit OSM | Thème | Détail d'un parcours, d'un groupe, d'une étape ; jamais en plein écran, ni sur une carte à plusieurs parcours |

Contenu du panneau :

| Mode | Panneau |
|---|---|
| Pente | Rampe, repères ≤ −3, 0, 4, 8, 12, ≥ 18 % |
| Difficulté | La même rampe, « Comme une pente de », et la phrase d'explication |
| Météo | Rampe Dos, Travers, Face avec les kilomètres ; phrase ; crédit Open-Meteo ; « Vent inconnu » s'il y en a |
| Revêtement | Un échantillon par classe présente, « Inconnu » en tiretés ; pas de pourcentage ; crédit OSM |
| Parcours, Étapes | Une ligne par tracé : case, échantillon, nom, distance |
| Retouche | Gardé, Nouveau tronçon, Tracé actuel (tiretés) |

- **Le bouton** rejoint la famille « Affichage » (BRANDING §3.8). Site : colonne en haut à droite,
  entre le fond de carte et « Masquer le tracé » (`order` 65 dans `index.css`), panneau ouvert vers
  l'intérieur. App : en bas à droite du plein écran, au-dessus de « Calques ». La vignette de l'app ne
  garde qu'« Agrandir » (`MOB-129`).
- **Fermé par défaut**, sauf au site sur une sortie à plusieurs parcours et sur un voyage : sans lui,
  rien sur la carte ne dit quel tracé est à quel groupe.
- **Les cases de visibilité déménagent** du panneau des fonds (site, `traceOptions`) et de la feuille
  des calques (app, `trackToggles`) vers la légende. Les étapes d'un voyage en gagnent dans l'app.
- En Météo, l'échantillon suit le tracé : rampe du vent pour ceux qui ont une prévision, bleu neutre
  pour les autres. Pas de ligne « Autres parcours ».

### La pente

- **Plus de « hors montée »** : tout le tracé prend le dégradé de Difficulté, carte et profil, plats et
  descentes compris.
- **Source : `smoothedGrades`** (±150 m), déjà écrite des deux côtés. Pente et Difficulté ne diffèrent
  plus que par le vent. Contrepartie acceptée : un raidard très court paraît un peu moins raide.
- `slope.neutral` reste pour un vent inconnu et pour un point sans altitude.

### L'infobulle du profil, la même partout et dans tous les modes

```
26,4 km · 392 m · 13 %
Asphalte
Vent dans le dos, 25 km/h        si une prévision existe
Équivalent 12,5 %                si une prévision existe
Ravitaillement : Café du Port    à proximité d'un point du parcours
```

- Le détail des montées (« Montée (i/n) », « Partie (j/m) ») disparaît de l'infobulle.
- Une ligne sans donnée ne s'affiche pas. Exception, gardée de `WEB-129` et `MOB-106` : en Météo et en
  Difficulté, un point sans vent connu dit « Vent inconnu ».

### Sorties à plusieurs parcours et voyages

- Interrupteur « Parcours | Météo » (sortie) et « Étapes | Météo » (voyage), site et app. L'app perd le
  Pente | Revêtement propre au profil de ces cartes (`MOB-105`).
- Hors Météo, le graphe est coloré **par la pente**, avec son échelle ; au site il prend aujourd'hui la
  couleur du parcours.
- App : en Météo, les autres parcours passent en bleu neutre. **Revient sur `MOB-152`.**
- Ce qui ne change pas : la Météo ne se propose que sur le parcours du groupe où l'on participe, jamais
  par défaut.

### Plein écran de l'app : un tiroir

- En bas : poignée « Profil », modes, échelle, graphe. **Replié à l'arrivée** : poignée et modes seuls.
- Deux positions, pas de crans. Le glissement ne part que de la poignée, pour ne gêner ni la carte ni
  le réticule du profil.
- Il remplace `routeMapBottomLayer` et se loge dans `PdlMapHero.bottomLayer`, déjà mesuré : les boutons,
  l'échelle et le crédit de la carte remontent avec lui.

### À ne pas défaire

- **En Météo, le profil reste coloré par la pente**, avec la bande du vent dessous (`WEB-129`,
  `MOB-106`). L'échelle au-dessus est celle du vent.
- La couleur ne parle jamais seule : chaque échantillon a son mot, l'infobulle écrit ce que la bande
  montre.
- Les crédits OSM et Open-Meteo restent atteignables partout où leurs données sont affichées : en
  plein écran, ils sont dans le panneau.
- Les arrondis de l'app passent par `jsRound` (`MOB-219`).

## 3. Lots

Pas de changement de contrat ni de backend. Chaque lot se livre seul ; le site et l'app avancent en
parallèle.

| Lot | Site | App | Contenu |
|---|---|---|---|
| 1 | `WEB-281` | `MOB-222` | La pente réelle partout, et l'infobulle commune |
| 2 | `WEB-282` | `MOB-223` | Le composant, le bouton et le panneau, l'échelle, la répartition ; dans l'app, le tiroir du plein écran et la retouche |
| 3 | `WEB-283` | `MOB-224` | Sorties à plusieurs parcours et voyages |
| 4 | `WEB-284` | (dans `MOB-223`) | La légende de la retouche |
| Plus tard | `WEB-285` | | Le planificateur |

Le lot 1 change la couleur de la pente : il ne doit pas traîner sans le lot 2, qui l'explique.

### Documentation à reprendre avec le code

- **Lot 1** : BRANDING §3.7 (« seules les montées se colorent »), `docs/design-system/project/cartographie.md`.
- **Lot 2** : BRANDING §3.7 (échelle et répartition au ton du thème) et §3.8 (bouton Légende, tiroir),
  même fichier du design system, puis republication de l'artefact (`BRAND-11`).
- **Lot 3** : une note dans `MOB-152`, `WEB-178` et `MOB-105` sur ce que ce plan remplace.

## 4. Tests

- **Unitaires** : le composant par mode et par ton ; l'infobulle ligne par ligne, avec et sans
  prévision ; mêmes valeurs attendues au site et dans l'app pour la couleur d'une pente lissée, une
  descente et un plat.
- **e2e web** : ouvrir le panneau, masquer un groupe, vérifier qu'il est ouvert d'emblée sur une sortie
  à plusieurs parcours et fermé sur un parcours.
- **Recette** : satellite en thème clair (panneau et échelle n'ont pas le même ton), tiroir et carte
  native sur Android et iOS, infobulle de cinq lignes sur un petit écran et à 130 % de texte.
