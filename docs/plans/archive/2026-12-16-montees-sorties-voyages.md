# Les montées d'une sortie et d'un voyage

> **Archivé le 18 décembre 2026.** Exécuté, recette faite le 16 décembre 2026 — `WEB-340`, `MOB-266`.

Plan du 2026-12-16, à partir d'une maquette faite et revue le même jour (§2). Ledger `WEB-340` (site) et
`MOB-266` (app). Il prolonge à la page d'une sortie et à celle d'un voyage ce que
[`2026-12-16-detail-des-montees.md`](2026-12-16-detail-des-montees.md) a livré sur la page d'un parcours
(`WEB-339`, `MOB-264`) : la couche « Cols et montées » de la légende, et le détail d'une montée.
Ni contrat d'API ni backend : les montées sont dans les `RouteDetailDto` que ces pages lisent déjà
(`/routes/bulk`), aucune couleur n'est ajoutée à `contracts/map-colors.yaml`.

Maquette : https://claude.ai/artifact/C7bApKtMTXntjcBRgfMcWp (sortie et voyage inventés, Chartreuse et Vercors).

> Affichage des montées sur les groupes d'une sortie et les étapes d'un voyage.

**Avancement** : lot 1 (le site, groupe ou étape choisis) codé le 2026-12-16, tests Vitest et e2e verts (`WEB-340`) ; lot 2 (« Tous » du site, aide) codé le 2026-12-16, tests Vitest et e2e verts, captures d'aide à prendre (`WEB-340`) ; lot 3 (l'app) codé le 2026-12-16, tests unitaires verts, Patrol vert, groupes et « Tous » compris (`MOB-266`) ; recette à faire partout.

## 1. Constat

Lecture du code du 2026-12-16, sans passage à l'écran.

- **Site** : ni la page d'une sortie ni celle d'un voyage ne montrent une montée. `RideDetailPage.tsx` et
  `TripDetailPage.tsx` dessinent leur carte par `OverviewMap` → `RoutesMapView`, qui n'a ni `ClimbLayer`
  ni case « Cols et montées » : celle de `WEB-339` est dans `RouteMapView` / `RouteTrackMap`, la carte d'un
  seul parcours. Sous la carte d'un enfant choisi, `OverviewMap` pose le revêtement et les points du
  parcours (`RouteSurfaceSummary`, `RouteWaypointList`), pas ses montées.
- **Les données sont là** : `rideDetailData.ts` et `tripDetailData.ts` lisent les parcours de tous les
  groupes ou de toutes les étapes en une fois (`useRoutesBulk`), en `RouteDetailDto` : `tracks[].climbs`
  avec leurs `parts`. L'étape montrée a en plus sa propre lecture (`OverviewLayerChild.route`, `WEB-329`).
- **App** : la page d'une étape (`stage_detail_page.dart`) a déjà la liste « Cols et montées »
  (`RouteClimbsSection`), mais toucher une ligne ne fait que placer le réticule (`_focusClimb`) : ni
  couche, ni détail. La page d'une sortie (`ride_detail_page.dart`, vue d'un groupe depuis `MOB-244`)
  et celle d'un voyage n'ont aucune montée.
- **Les briques existent** : au site `components/route/climbs/` (`ClimbLayer`, `ClimbList`, `ClimbPanel`,
  `ClimbDetail`, `ClimbProfile`), `lib/climbSections.ts`, `hooks/useClimbSelection.ts` (`?montee=N`),
  `focusRange` de `useMapChartZoomSync` ; à l'app `domain/route_climbs.dart`, `climb_detail_sheet.dart`,
  `climb_profile.dart`, `route_climb_layer_provider.dart`, `routeOpenClimbProvider`.

## 2. Décisions (maquette du 2026-12-16)

### Un groupe ou une étape choisis : comme la page d'un parcours

- La **case « Cols et montées »** dans le panneau « Légende » de la carte, décochée par défaut, dessine
  sur le tracé du groupe ou de l'étape choisis un liseré sous chaque montée et une pastille de catégorie
  au sommet. Les autres parcours, masqués ou en bleu neutre, n'ont pas de liseré.
- La **liste « Cols et montées (N) »** du groupe ou de l'étape se place dans sa colonne
  (`ChildPanel`), sous ses chiffres. Chaque ligne est un bouton.
- Un clic sur une ligne, sur un liseré ou sur une pastille **ouvre le détail de la montée** : sur
  ordinateur à la place de la colonne, carte et profil cadrés sur la montée ; sur téléphone dans une
  feuille du bas. Le contenu est celui de `WEB-339` : profil par tranches avec la pente écrite, passages
  raides, six chiffres, revêtement de la montée. « ← Montées » rend la colonne du groupe ou de l'étape.
- **Adresse** : `?montee=N` sur l'adresse du groupe ou de l'étape (`…/groupes/{id}?montee=2`,
  `…/etapes/{id}?montee=2`), N le numéro de la montée dans la liste de **ce** parcours, à partir de 1. Le
  même numéro qu'en ouvrant la montée depuis la page du parcours : un lien se comprend partout.
  `?montee` ne survit pas à un changement de groupe ou d'étape dans la barre, ni au passage à « Tous ».

### « Tous » d'une sortie : une colonne par parcours

- Une section **« Cols et montées »** sous les cartes de groupe : un tableau d'**une colonne par groupe**,
  l'en-tête portant la couleur du tracé du groupe, son nom, le nom du parcours (lien vers sa page), sa
  distance, son dénivelé et son nombre de montées ; dessous, ses montées **dans l'ordre du parcours**
  (badge de catégorie, nom, « au X km · longueur · D+ · pente moyenne »).
- Un col commun à deux groupes figure **dans chacune de leurs colonnes** : aucun rapprochement entre
  parcours, rien à calculer. Écarté : un tableau montée × groupe, qui demandait de décider que deux montées
  sont le même col (même nom au même sommet) et laissait les montées sans nom dans une ligne « Autres
  montées ».
- Deux groupes sur le même parcours : une seule colonne, les deux noms en en-tête.
- Un groupe sans parcours, ou un parcours sans montée : sa colonne le dit (« Pas de parcours », « Aucune
  montée »). Aucune montée dans aucun parcours : pas de section.
- Un clic sur une montée **ouvre le groupe sur cette montée** (`…/groupes/{id}?montee=N`), avec la règle
  d'historique de la barre (`WEB-310` : le premier choix empile, le retour ramène à « Tous »).
- Téléphone (sous 48em) : une colonne n'est plus lisible ; une section par groupe, l'une sous l'autre,
  avec le même en-tête et la même liste.

### « Tous » d'un voyage : le profil enchaîné, puis une carte par étape

- Une section **« Cols et montées du voyage »** : un résumé (« 5 montées · 4 cols · 2 410 m de dénivelé
  en montée »), un **profil des étapes mises bout à bout**, une étape par couleur de tracé, chaque montée
  marquée sous l'axe à la couleur de sa catégorie ; puis **une carte par étape** avec sa liste.
- Un clic sur une montée, dans une carte ou sur sa marque du profil, **ouvre l'étape sur cette montée**
  (`…/etapes/{id}?montee=N`, N dans la liste de l'étape). « ← Montées » laisse sur l'étape ; le retour du
  navigateur ramène à « Tous ».
- Un voyage d'une seule étape (dessiné comme une sortie seule, `WEB-324`) : la page de l'étape, rien de
  plus.
- Le profil enchaîné est un **résumé** : il ne suit ni le pointeur ni la carte, et il ne porte pas de
  pente ; la pente est dans le détail. Le « dénivelé en montée » est la somme des `elevationGain` des
  montées, pas le D+ des étapes (qui compte aussi les bosses non détectées) : le libellé le dit.

### Ce qui ne change pas

- La catégorie d'une montée reste celle du backend (`ClimbDto.category`), jamais recalculée.
- Les montées d'un parcours à plusieurs pistes gardaient le repère de leur piste, défaut antérieur à ce
  plan ; leurs km sont corrigés depuis le 2026-12-16, sur le site et dans l'app (`MOB-265`).
- Aucun nom de membre n'apparaît dans ces sections (`API-144`) : il n'y a que des parcours et des montées.

## 3. Site — `WEB-340`

| Fichier | Changement |
|---|---|
| `components/route/RoutesMapView.tsx` | Avec un enfant choisi (`chosen`) : `ClimbLayer` sur sa trace, la case « Cols et montées » dans `TraceLegendControl` (prop `layers`, comme `RouteMapView`), le cadrage d'une montée ouverte par `focusRange(min, max, trackIndex)` une fois la carte chargée ; rien sur « Tous » |
| `components/publication/OverviewMap.tsx` | Fait passer à `RoutesMapView` la couche et la montée ouverte de l'enfant choisi ; `ClimbPanel` à côté de la carte quand une montée est ouverte |
| `components/publication/ChildPanel.tsx` | La liste `ClimbList` de l'enfant, sous ses chiffres ; la colonne remplacée par `ClimbDetail` quand une montée est ouverte (ordinateur) |
| `components/publication/ChildClimbsTable.tsx` (nouveau) | « Tous » d'une sortie : une colonne par parcours (§2), `table` à l'ordinateur, sections empilées au téléphone ; un lien par montée vers l'adresse du groupe avec `?montee=N` |
| `components/publication/StageClimbsOverview.tsx` (nouveau) | « Tous » d'un voyage : résumé, profil enchaîné (SVG, ton du thème, catégories en aplat de `CLIMB_CATEGORY_COLORS`), une carte par étape |
| `pages/ride/RideDetailPage.tsx`, `pages/trip/TripDetailPage.tsx` | `useClimbSelection` sur les montées de l'enfant choisi ; les sections de « Tous » ; `?montee` effacé en changeant d'enfant |
| `hooks/useClimbSelection.ts` | Inchangé si possible ; sinon, prendre la liste de l'enfant choisi plutôt que celle de la page |
| `locales/{fr,en}/common.json` | Libellés du §3.1 |
| `pages/help/content/` | Les pages d'aide de la sortie et du voyage (« Cols et montées »), fr et en, avec une marque `<!-- capture: … -->` par capture à reprendre |

### 3.1 Libellés

| Clé | fr | en |
|---|---|---|
| `publication.climbs.title` | Cols et montées | Climbs |
| `publication.climbs.byRouteHint` | Dans l'ordre du parcours ; un clic ouvre la montée dans son groupe | In route order; select one to open it in its group |
| `publication.climbs.tripTitle` | Cols et montées du voyage | Climbs on this trip |
| `publication.climbs.tripSummary` | {{climbs}} montées · {{named}} cols · {{gain}} de dénivelé en montée | {{climbs}} climbs · {{named}} named · {{gain}} climbed |
| `publication.climbs.at` | au {{km}} · {{length}} · {{gain}} · {{grade}} | at {{km}} · {{length}} · {{gain}} · {{grade}} |
| `publication.climbs.none` | Aucune montée | No climbs |
| `publication.climbs.noRoute` | Pas de parcours | No route |

« cols » compte les montées qui ont un nom (`ClimbDto.name`) ; les pluriels passent par i18next.

### 3.2 Tests

- Vitest : `ChildClimbsTable` (ordre, col commun dans deux colonnes, deux groupes sur un parcours, groupe
  sans parcours, liens `?montee=N`), `StageClimbsOverview` (somme des `elevationGain`, compte des cols,
  liens vers l'étape), `RoutesMapView` (case absente sur « Tous », présente avec un enfant choisi qui a des
  montées), `RideDetailPage` / `TripDetailPage` (`?montee=2` ouvre le détail, changer de groupe l'efface).
- e2e : `frontend/e2e/ride-climbs.e2e.ts` et `trip-climbs.e2e.ts` — case de la légende, clic sur une ligne
  puis « ← Montées », lien depuis « Tous » qui arrive sur le groupe ou l'étape avec le détail ouvert, retour
  du navigateur.

## 4. App — `MOB-266`

| Fichier | Changement |
|---|---|
| `features/rides/presentation/pages/ride_detail_page.dart` | Vue d'un groupe : la section « Cols et montées » (`RouteClimbsSection`) ; toucher une ligne ouvre `showClimbDetail` ; « Tous » : une section par groupe, empilées (pas de tableau, comme le tableau météo écarté par `MOB-244`) |
| `features/trips/presentation/pages/stage_detail_page.dart` | `_focusClimb` remplacé par l'ouverture du détail (`showClimbDetail`, `routeOpenClimbProvider`), réticule compris |
| `features/trips/presentation/pages/trip_detail_page.dart` | « Cols et montées du voyage » : le résumé et une section par étape ; le profil enchaîné n'y est pas (écran étroit : écarté pour ce lot) |
| Cartes plein écran de la sortie et de l'étape | La case « Cols et montées » dans leur légende, liseré et pastilles sur le parcours du groupe ou de l'étape (`route_climb_layer_provider.dart`) |
| Liens profonds | `?montee=N` sur `rideGroup` et `stage`, lu dans `config/router.dart` comme `MOB-264` le fait pour la page d'un parcours (`initialClimb`) ; `contracts/routes.yaml` ne change pas |
| `assets/l10n/{fr,en}.json` | Les libellés du §3.1, sous `rides.climbs.*` et `trips.climbs.*` |

Tests : widget tests des sections de « Tous » (ordre, col commun, groupe sans parcours) et de l'ouverture
du détail depuis la page d'un groupe et d'une étape ; Patrol `patrol_test/ride_climbs_test.dart` (ouvrir un
groupe, toucher une montée, la feuille, la fermer).

## 5. Lots

| Lot | Ledger | Contenu |
|---|---|---|
| 1 | `WEB-340` | Site, groupe ou étape choisis : couche, liste, détail, adresse (§2, première partie) |
| 2 | `WEB-340` | Site, « Tous » d'une sortie et d'un voyage, aide |
| 3 | `MOB-266` | App, les deux à la fois |

Les lots 1 et 3 peuvent avancer en parallèle ; le lot 2 suit le lot 1 (ses liens ouvrent ce qu'il livre).
Aucun backend, aucun test backend.

## 6. Recette

- Site, ordinateur : une sortie de trois groupes dont deux sur le même parcours et un sans parcours ;
  « Tous », puis un clic sur un col commun depuis chaque colonne ; le retour du navigateur ; un voyage de
  trois étapes, son profil enchaîné, un clic sur une marque ; le fond satellite.
- Site, Chrome sur téléphone : les sections empilées de « Tous », la feuille du bas sur un groupe, un lien
  `…/groupes/{id}?montee=2` partagé.
- App, Android et iPhone : la vue d'un groupe et la page d'une étape, la feuille, la légende du plein écran,
  un lien `?montee=` ouvert depuis un message.
