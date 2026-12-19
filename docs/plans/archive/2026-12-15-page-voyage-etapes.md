# Page d'un voyage : choisir une étape sans changer de page

Plan du 2026-12-15, issu de l'audit du même jour qui compare la page d'une sortie et celle d'un voyage. Ledger
`WEB-324` à `WEB-327` (les écarts à corriger tout de suite), `WEB-328` (le code commun), `WEB-329` (la page du
voyage alignée). Codé, e2e verts et recette faite le 2026-12-16 ; reste l'app (`MOB-261`). Les décisions sont au §4, arbitrées le même jour.

**État au 2026-12-19 : exécuté, archivé le 2026-12-19.** Site livré le 2026-12-16 (`WEB-324` à `WEB-329`), complété le
2026-12-18 par `WEB-343` et `WEB-346` ; l'app livrée le 2026-12-19 (`MOB-261`, plan technique
[`2026-12-18-voyage-etapes-app.md`](2026-12-18-voyage-etapes-app.md), archivé le même jour). Aucun reste : toutes les
entrées sont closes.

Le modèle suivi est celui de la page d'une sortie depuis `WEB-310`
([`2026-12-11-page-sortie-groupes.md`](2026-12-11-page-sortie-groupes.md)) : une page, une barre « Tous » + un bouton
par enfant, une seule carte.

## 1. Constat

La sortie et le voyage sont deux publications qui ont des enfants : les groupes pour l'une, les étapes pour l'autre.
Depuis `WEB-310`, elles ne s'affichent plus de la même façon.

| | Sortie | Voyage |
|---|---|---|
| Lire un enfant | Sur la même page : une barre, l'adresse `…/groupes/{id}`, la page n'est pas démontée | Sur une autre page, `StageDetailPage` (`ChildDetailShell`, `SiblingNav`) |
| Carte d'ensemble | `RideOverviewMap`, une couche par parcours distinct (`rideMapRoutes`) | `TripOverviewMap`, une couche par étape |
| Carte d'un enfant | La même instance : son tracé au calque choisi, le profil, les autres parcours masqués dans la légende | `RouteMapPanel` sur une autre page, sans les autres étapes |
| Météo d'ensemble | « Météo au départ » et un tableau comparatif (`GroupWeatherTable`) | Une ligne par carte d'étape, pas de tableau |
| Un seul enfant | Carte d'une seule route (`RouteMapPanel`), profil, plein écran, point partagé avec « Heure par heure » | La carte d'ensemble, sans rien de tout ça (`WEB-324`) |
| `#meteo` | Suivi (`useScrollToAnchor`) | Pas suivi (`WEB-325`) |
| Chargement | N'attend pas `GET team` (`WEB-166`) | Attend l'équipe, puis redirige si elle a désactivé les voyages ou les parcours (`WEB-326`) |
| « GPS » | Dans l'en-tête ou à côté du groupe choisi, pour toute personne qui lit, même une fois la sortie terminée (`WEB-286`) | Sur la carte d'étape : personnes inscrites seulement, étape pas finie. Sur la page de l'étape : tout le monde (`WEB-327`) |

Le code est en double sans rien partager : l'état survol/choix d'un tracé, l'ancre `#meteo`, l'idée de « seul enfant »
(`soloGroup`/`ownLeg` d'un côté, `onlyStage`/`singleLeg` de l'autre), deux cartes d'ensemble qui enveloppent chacune
`RoutesMapView`, deux constructions des éléments de carte.

## 2. Lots

Chaque lot se livre seul, avec ses tests unitaires au vert.

| Lot | Ledger | Contenu |
|---|---|---|
| 0. Écarts | `WEB-324` à `WEB-327` | Les quatre défauts de l'audit, corrigés sur la page actuelle. Ils ne dépendent pas de la suite : le code de `WEB-324` et `WEB-325` devient ensuite le « seul enfant » partagé du lot 1. **Codé le 2026-12-15** (route `tripMap` ajoutée), tests unitaires et e2e verts |
| 1. Code commun | `WEB-328` | Les pièces partagées du §3, la page de la sortie y passe **sans aucun changement visible** (e2e `ride-groups`, `flow-rides`, `weather`, `routes-render` inchangés et verts). **Codé le 2026-12-15** : DOM de la sortie identique (instantanés de ses 100 tests), e2e à relancer |
| 2. Barre et vue d'étape | `WEB-329` | `trip-detail` et `stage-detail` montent `TripDetailPage` ; la barre ; la colonne d'une étape ; préchargement réuni ; `StageDetailPage` supprimée. La carte reste celle d'aujourd'hui (`TripOverviewMap` sur « Tous », `RouteMapPanel` sur une étape). **Codé le 2026-12-16** : `ChildPanel` découpé dans `RideGroupPanel` (DOM de la sortie identique), `TripStageBar`, `TripThreadLinks`, `stageDetailData.ts`, `ChildDetailShell` et `SiblingNav` supprimés, e2e adaptés et `trip-stages` verts |
| 3. Une seule carte | `WEB-329` | La carte d'ensemble commune pour le voyage, la même instance pour toutes les vues. **Codé le 2026-12-16** : `MapTraces` (`src/lib/mapTraces.ts`) sous `rideMapRoutes` et `tripMapStages`, `TripOverviewMap` sur `OverviewMap`, Pente et Revêtement ouvrent une étape, `.detail-map--switch` supprimé ; DOM de la sortie identique, e2e verts |
| 4. Météo et téléphone | `WEB-329` | Tableau comparatif des étapes sur « Tous », section complète de l'étape, barre défilante. **Codé le 2026-12-16** : `StageWeatherTable` sur `ChildWeatherTable` (`departure: 'day'`, une ligne « n · étape », aucune en gras, pas d'ancre `#meteo` sur « Tous »), la barre au téléphone vient du code commun ; e2e verts |
| 5. Fin | `WEB-329` | e2e, pages d'aide « Rejoindre un voyage » et « Organiser un voyage » et leurs captures (`scripts/help-captures.mjs`), page Fonctionnalités (`TripVisual`). **Textes codés le 2026-12-16** (aide `join-trip`, `organize-trip`, `places-tags-pages`, `/fonctionnalites`, `PRODUCT_SHEET`, `BRANDING`), scénario de capture `join-trip` du site réécrit. **e2e verts et captures reprises le 2026-12-16**, recette faite le même jour |

L'app suivra comme pour `MOB-244`, une fois le site arbitré et livré : `MOB-261`, ouverte le 2026-12-16. Livrée le 2026-12-19,
sur le plan [`2026-12-18-voyage-etapes-app.md`](2026-12-18-voyage-etapes-app.md).

## 3. Code commun (`WEB-328`)

Le principe : le composant générique reçoit des enfants **déjà décrits** (identifiant, adresse, titre, sous-titre,
couleur du tracé), et l'adaptateur propre à la sortie ou au voyage les construit. Aucun composant commun ne lit `RideDto`
ou `TripDto`.

| Pièce commune | Vient de | Utilisée par |
|---|---|---|
| `PublicationChildBar` (barre « Tous » + enfants, liens, `aria-current`, `--group-bar-height`, défilement horizontal) | `RideGroupBar` | Sortie (groupes, celui de la personne d'abord), voyage (étapes dans l'ordre, numéro + date courte) |
| `useChildView` (l'enfant affiché d'après l'adresse, la vue gardée après une action, le défilement vers la barre, l'historique) | `RideDetailPage.tsx` l. 133-257 | Les deux pages. La règle d'arrivée reste dans l'adaptateur : le groupe de la personne pour une sortie, « Tous » pour un voyage (§4) |
| `useTraceHighlight` (survol, choix au clic, `lit`) | Écrit deux fois, à l'identique | Les deux pages |
| `OverviewMap` : une carte, des tracés, un tracé choisi et ses calques, l'interrupteur | `RideOverviewMap` + `TripOverviewMap` | Les deux. Les modes de « Tous » viennent de l'adaptateur : « Parcours » + calques qui choisissent un groupe pour la sortie, « Étapes \| Météo \| Difficulté » sur toutes les étapes pour le voyage (`WEB-118`, `WEB-247` gardés) |
| `MapTraces` (`items`, `itemIdByChildId`, `indexByChildId`) | `rideMapRoutes` | `rideMapRoutes` (une couche par parcours distinct) et un nouveau `tripMapStages` (une couche par étape), même forme de sortie. **Reporté au lot 3** |
| ~~`SoloRouteMap`~~ | Branche `soloRouteSlug` de `RideDetailPage` | **Écarté au lot 1** : `RouteMapPanel` est déjà la pièce commune (`WEB-324`) ; l'état de `useWeatherFocus`, partagé avec la section météo, et la classe de la boîte restent à la page |
| `ChildWeatherTable` (une ligne par enfant : départ, verdicts, lien vers sa météo) | `GroupWeatherTable` | Sortie (groupes, même jour), voyage (étapes, la date de chacune) |
| Ancre `#meteo` : une constante, `useScrollToAnchor` et son `settleMs` | `WEATHER_ANCHOR` de la page sortie, `CHILD_WEATHER_ANCHOR` de `useWeatherFocus` | Les deux pages (`WEB-325`) |
| `ChildPanel` (titre de l'enfant, sa couleur, ses badges, « GPS » à côté du nom, puis `StatsCard`) | `RideGroupPanel` + `GroupStats` | Groupe (avec inscription, capitaine), étape (sans inscription). Fait au lot 2 (`components/publication/ChildPanel.tsx`) |

Ce qui disparaît au lot 2 : `StageDetailPage`, `stageDetailData.ts` (réuni dans `tripDetailData.ts`), et
`ChildDetailShell` et `SiblingNav`, que seule la page d'étape utilise encore. `StatsCard` reste, `GroupStats` s'en sert.
`StageFullscreenMapPage` reste : son retour mène à l'adresse de l'étape, c'est-à-dire au voyage ouvert sur cette étape.

Les classes CSS (`.group-bar`, `.ride-groups-page`) et les `data-testid` de la sortie ne changent pas au lot 1 :
les e2e de la sortie s'en servent. La barre du voyage reçoit les siens en paramètre.

## 4. Décisions du 2026-12-15

| Sujet | Décision |
|---|---|
| Forme | Une barre « Tous » puis un bouton par étape (numéro, nom, date courte, distance), collée en haut pendant le défilement |
| Adresse d'une étape | Inchangée (`…/etapes/{stageSlug}`) : elle ouvre la page du voyage sur cette étape. Titre d'onglet, aperçu de partage (`stageMeta`) et lien vers l'app inchangés |
| Arrivée | L'adresse nue du voyage ouvre toujours « Tous », pour tout le monde : on rejoint un voyage, pas une étape. Donc pas de `?vue=tous` |
| Historique, `?color=`, scroll | Les règles de `WEB-310` §3 telles quelles (`useChildView`) |
| Zéro étape ou une seule | Pas de barre. La carte d'une sortie solo (`WEB-324`) |
| Adresse de l'étape d'un voyage d'une étape | Pas de redirection vers le voyage, à la différence d'une sortie solo (`WEB-79`) : l'adresse montre l'unique étape choisie, son fil compris |
| Plein écran d'un voyage sans étape | Une nouvelle route `tripMap` (`…/voyages/{voyage}/carte`, site seul, comme `rideMap`) dans `contracts/routes.yaml` (`WEB-324`) |
| Étape supprimée | « Tous », avec un message au-dessus, comme un groupe supprimé |
| Colonne d'une étape | (Aussi à l'adresse nue d'un voyage d'une étape, et « J'y vais » dans l'en-tête du voyage seul, depuis `WEB-346`.) Départ et lieux, chiffres (`StatsCard`, arrivée estimée), consignes de l'étape, « GPS » à côté de son nom. Les consignes du voyage restent sur « Tous » (lot 2) ; sur « Tous », un lien vers le fil de chaque étape déjà commentée |
| Carte d'une étape | Son tracé au calque choisi (Pente par défaut), les autres étapes masquées et cochables dans la légende, le profil, le plein écran `stageMap` |
| Calques sur « Tous » | Comme la sortie : « Étapes \| Météo \| Difficulté » restent sur toutes les étapes à la fois (`WEB-118`, `WEB-247`) ; Pente et Revêtement sont aussi offerts et ouvrent une étape dans ce calque : l'étape du jour pendant le voyage, sinon la première qui a un parcours |
| Météo | « Tous » : un tableau, une ligne par étape, un clic ouvre l'étape sur sa « Météo du parcours ». Étape : la section complète, point partagé avec la carte (`WEB-117`) |
| Commentaires | Étape choisie : le fil de l'étape (`trip-stage-comments`). « Tous » : le fil du voyage. Un lien de l'un vers l'autre |
| Personnes | Tout le voyage, dans toutes les vues |
| Rejoindre / Quitter | Dans l'en-tête, comme aujourd'hui. Rien de collé en bas sur téléphone |
| « GPS » | « Tous » : dans l'en-tête si le voyage n'a qu'une route (sa propre route sans étapes, ou son unique étape lue à l'adresse nue, comme une sortie solo ; précisé le 2026-12-16 au lot 2, faute de quoi cette adresse n'aurait plus de « GPS »), sinon rien. Étape choisie : à côté de son nom, pour toute personne qui lit, même une fois finie (`WEB-286`, la règle de `WEB-327`). Plus de « GPS » sur les cartes d'étape |
| Route propre d'un voyage qui a des étapes | Précisé le 2026-12-16 au lot 3 : elle ne compte que si le voyage n'a aucune étape, déjà la règle de `TripFullscreenMapPage` et de `tripMapDataRedirect`. Sur « Tous », la carte dessine alors les étapes, et un voyage d'une étape qui a aussi sa route devient solo sur la route de l'étape. Sinon, la vue d'une étape n'aurait aucun tracé choisi sur la carte unique |
| Étape sans parcours | La carte reste, tous les tracés en neutre, comme un groupe sans parcours (lot 3) |
| Signaler | Le voyage, depuis toutes les vues (une étape n'a pas de `ReportTargetType`, `WEB-206`) |

Ni contrat d'API, ni backend. Seul `contracts/routes.yaml` change (`tripMap`).

Écartés : rester sur une page d'étape séparée (le modèle d'avant `WEB-310`) ; arriver sur l'étape du jour (il faudrait
`?vue=tous` sur l'adresse nue, pour un gain qui ne vaut que pendant le voyage) ; Pente et Revêtement sur toutes les étapes
à la fois (`RoutesMapView` ne le sait pas, et la sortie ne le fait pas non plus) ; le fil du voyage dans toutes les vues
(celui de l'étape serait relégué).

## 5. Tests à reprendre

Unitaires : `TripDetailPage.test.tsx`, `StageDetailPage.test.tsx` (à fondre dans le premier),
`StageFullscreenMapPage.test.tsx`, `TripOverviewMap.test.tsx`, `TripStageCard.test.tsx`. Au lot 1, ceux de la sortie
doivent rester verts sans être modifiés, à part les imports : `RideDetailPage`, `RideOverviewMap`, `RideGroupBar`,
`RideGroupCard`.

e2e : `flow-trips`, `routes-render` (écrans `trip` et `stage`), `outsider`, `p2-content`, `route-maps`, `weather`.
Un nouvel e2e, `trip-stages` : choisir une étape, changer, revenir en arrière, avec le même nœud
`canvas.maplibregl-canvas`.

## 6. Recette

Grand écran et téléphone, clair et sombre : un voyage de trois étapes dont une sans parcours ; un voyage d'une étape ;
un voyage sans étape sur sa propre route ; une personne inscrite, une membre sans inscription, une anonyme, une
personne qui lit par lien un voyage d'équipe privée ; un voyage sans prévision, un voyage terminé, un voyage annulé.
