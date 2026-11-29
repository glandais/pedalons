# Formulaire de sortie : météo au départ, choix du parcours, pratique du groupe

Écrit le 29 novembre 2026. **État : plan, rien de codé.** Ledger `API-232` (contrat et backend),
`WEB-232` (site), `MOB-199` (application).

Marques : **(lu)** relu dans le code le 29 novembre 2026 ; **(supposé)** à vérifier pendant le codage ;
**[tranché]** décidé par le propriétaire le 29 novembre 2026 ; **[proposé]** choix de cette note, le plus
prudent, à changer sans bloquer un lot.

---

## 1. En une page

Dans le formulaire de création et d'édition d'une sortie (`frontend/src/components/ride/RideEditor.tsx`) :

- **la météo au départ s'affiche dès que le lieu et la date le permettent**, sortie enregistrée ou non ;
- **« Sélectionner un parcours » devient un bouton d'action à plusieurs entrées**, pour la sortie comme
  pour chaque groupe : sélectionner (entrée principale), générer, importer un GPX, tracer sur la carte,
  même parcours qu'un autre groupe, dérivé d'un autre groupe ;
- **le sélecteur filtre et trie** : distance au départ, nom, distance, revêtement, vent (celui du départ
  par défaut), tri par dernière utilisation dans une sortie, les parcours jamais utilisés en premier ;
- **un parcours dont le départ ou l'arrivée s'écarte de ceux de la sortie est signalé**, sans bloquer ;
- **chaque groupe peut porter une pratique** (route, gravel, VTT), dans les sorties et les modèles ; elle
  prérègle le sélecteur, le générateur et le tracé.

Périmètre **[tranché]** : backend, site et application. L'application garde son interface actuelle et ne
reçoit que la pratique du groupe.

Ordre **[tranché]** : le contrat et le backend d'abord (lot A), puis le site en une fois (lot B) et
l'application (lot C), ces deux derniers en parallèle. Le sélecteur n'est ainsi écrit qu'une fois, avec
son tri et son vent par défaut définitifs.

## 2. État des lieux

- **(lu)** `RideEditor.tsx` ouvre `RoutePickerModal` par un bouton « Sélectionner un parcours », pour la
  sortie (`routeSlug`) et pour chaque groupe (`groups[i].routeSlug`), puis `CreateRouteModal` par le bouton
  « Créer un parcours » de la modale.
- **(lu)** `frontend/src/components/route/RoutePickerModal.tsx` ne connaît que la recherche par nom et la
  pagination, et ne demande rien tant qu'il est fermé (`enabled: isOpen`, constat de l'audit SSR). Il est
  partagé avec `TripEditor`.
- **(lu)** `GET /api/teams/{teamSlug}/routes` accepte déjà `search`, `minDistance`/`maxDistance`,
  `surfaceType`, `windDirection`, `hilliness`, `tags`, `nearLat`/`nearLon`/`nearRadius`/`nearType`,
  `view=COMPACT`. `RouteSortBy` s'arrête à `DISTANCE`, `ELEVATION_GAIN`, `HILLINESS`, `DATE_TIME`.
- **(lu)** `RouteDto` (ligne de liste) ne porte ni départ, ni arrivée, ni vent ; `RouteDetailDto` porte
  `start` et `end`.
- **(lu)** Le vent d'un parcours (`Route.windDirection`, huit secteurs) est calculé par
  `service/route/WindEstimator` ; le filtre est une égalité stricte (`RouteRepository`, `te.windDirection =
  :windDirection`). **(supposé)** le secteur est celui d'où souffle le vent pour lequel le parcours est
  favorable ; à confirmer dans `WindEstimator` avant de le prérégler avec le vent du départ (§4.2).
- **(lu)** La météo ne se lit que dans le cache (`service/weather/`), alimenté toutes les cinq minutes par
  `WeatherPlanner` à partir des sorties publiées, des étapes et des aperçus GPX datés. Les seules lectures
  sont `…/rides/{slug}/weather`, `…/trips/{slug}/weather` et `/api/gpx-previews/{id}/weather`. Un aperçu
  qui vient d'être daté inscrit sa demande tout de suite (`WeatherPlanner.requestPreview`).
- **(lu)** `RouteGeneratorModal` (`RouteGeneratorPanel` en `layout="modal"`) et `RouteRetouchModal`
  existent ; `RouteEditor` accepte `initialGpxFile`, `initialDraw` et une proposition transmise
  (`useRouteEditorHandoff`), que `CreateRouteModal` ne relaie pas encore.
- **(lu)** Un groupe sans parcours roule celui de la sortie (« its own, else the ride's », `RideGroupDto`).
- **(lu)** `RideGroup`, `RideTemplateGroup`, `GroupRequest` et `RideTemplateGroupRequest` n'ont aucun champ
  de pratique. Les groupes d'un modèle ne portent pas de parcours.
- **(lu)** Version du contrat : `16.12.2`. Dernière migration : `V96`.

## 3. Lot A : contrat et backend (`API-232`)

Tout est additif : une version mineure, `16.13.0`, compatible avec le déploiement progressif et avec
l'application déjà installée.

### 3.1 Météo en un point

`GET /api/teams/{teamSlug}/weather/departure?lat=&lon=&at=` rend un `DepartureWeatherDto` (le type
existe : état, conditions dont le vent, lever et coucher du soleil, `fetchedAt`).

- **[tranché]** Demande puis relecture : quand la cellule manque ou a vieilli, la lecture inscrit une
  demande pour elle, sur le modèle de `requestPreview`, et répond `UNAVAILABLE` ; le site relit quelques
  secondes plus tard. Au-delà de sept jours : `NOT_YET_AVAILABLE` avec `availableFrom`, sans demande.
- Réservé à qui peut créer une sortie dans l'équipe (organisation, administration de plateforme), et
  borné en fréquence par compte **[proposé]** : la demande déclenche un appel au fournisseur.
- La demande n'est rattachée à aucune entité : le passage suivant du planificateur ne la réécrit pas.
  C'est voulu, la sortie enregistrée et publiée prend le relais.
- Mêmes en-têtes que les autres lectures de météo (`private, no-cache`, ETag, `no-store` pour
  `UNAVAILABLE`).
- Test : ressource (droits, borne, états), et un test du planificateur pour la demande isolée.

### 3.2 Tri par dernière utilisation

- `RouteSortBy.LAST_USED` et, sur `RouteDto`, `lastUsedAt` (date de la sortie la plus récente qui roule le
  parcours).
- **[tranché]** Seules les sorties comptent : le parcours de la sortie ou celui d'un de ses groupes,
  brouillons compris. Les étapes de voyage ne comptent pas.
- **[tranché]** Le tri et le champ ne sont offerts qu'à qui organise ou administre l'équipe : la date
  vient de sorties que les autres ne voient pas. Pour tout autre appelant, `lastUsedAt` est absent et
  `sortBy=LAST_USED` est refusé (400) **[proposé]**.
- En `DESC`, les parcours jamais utilisés viennent en premier (`NULLS FIRST`), puis du plus récent au
  plus ancien ; `te.id` départage.
- Une seule requête pour la page : sous-requête corrélée ou jointure agrégée, jamais une lecture par
  ligne. Le test de nombre de requêtes de la liste des parcours doit rester vert.

### 3.3 Départ, arrivée et vent dans la ligne de liste

`RouteDto` gagne `start`, `end` (`GeoJsonPoint`) et `windDirection`, présents aussi en `view=COMPACT`.
Le site en tire la distance au départ de la sortie, l'écart de départ et d'arrivée, et l'affichage du
vent, sans requête de plus. **(supposé)** les deux points sont déjà en base pour la recherche de
proximité ; à localiser.

### 3.4 Pratique du groupe

- **[tranché]** Trois valeurs, `ROAD`, `GRAVEL`, `MTB`, champ facultatif. **[proposé]** une énumération
  `Practice` distincte de `RouteGeneratorType`, dont elle a les valeurs : le groupe ne dépend pas du
  générateur.
- Migration `V97` : colonne nullable `practice` sur les groupes de sortie et de modèle. Nullable et sans
  valeur par défaut, donc lisible par la version précédente pendant le déploiement.
- Contrat : `GroupRequest.practice`, `RideGroupDto.practice`, `RideTemplateGroupRequest.practice`,
  `RideTemplateGroupDto.practice`. Une sortie créée depuis un modèle reprend la pratique de chaque groupe.
- Couleur : `contracts/brand-colors.yaml` si la pratique s'affiche en pastille, sur les familles du
  revêtement **[proposé]**.

## 4. Lot B : site (`WEB-232`)

### 4.1 Le bouton d'action

Un composant commun à la sortie et aux groupes, bouton principal et menu (Mantine `Button` + `Menu`) :

| Entrée | Offerte quand | Ce qu'elle ouvre |
|---|---|---|
| Sélectionner un parcours (principale) | toujours | le sélecteur (§4.2) |
| Générer un parcours | le générateur est offert à l'équipe et à la personne, quota non épuisé | `RouteGeneratorModal`, départ et arrivée de la sortie, type selon la pratique ; la proposition retenue part dans `CreateRouteModal` |
| Importer un GPX | toujours | `CreateRouteModal` sur le champ de fichier |
| Tracer sur la carte | planificateur utilisable, quota non épuisé | `CreateRouteModal` avec `initialDraw` |
| Même parcours qu'un autre groupe | sur un groupe, quand un autre groupe ou la sortie a un parcours | une liste des groupes ; le choix copie le `routeSlug` |
| Dérivé d'un autre groupe | sur un groupe, quand un autre groupe a un parcours et que la retouche est offerte pour lui | `RouteRetouchModal` en ajustement de distance sur ce parcours ; la proposition retenue part dans `CreateRouteModal` |

- `CreateRouteModal` relaie `initialGpxFile`, `initialDraw` et la proposition transmise à `RouteEditor`.
- La retouche ouvre aujourd'hui l'éditeur par navigation : ici elle doit ouvrir `CreateRouteModal`, sinon
  le formulaire de sortie est perdu. Elle crée un **nouveau** parcours, celui du groupe d'origine reste
  intact.
- Une entrée indisponible à cause du quota reste visible et grisée, avec la raison (comme `WEB-217`) ;
  une entrée sans objet (pas d'autre groupe, moteur absent) n'est pas affichée.
- Générer, tracer et dériver comptent sur le quota de tracés de l'équipe.

### 4.2 Le sélecteur

`RoutePickerModal` reçoit un contexte facultatif (départ et arrivée de la sortie, vent, pratique) ;
sans lui, il se comporte comme aujourd'hui, ce que `TripEditor` garde.

- Filtres : nom, distance (min, max), revêtement, vent, rayon autour du départ. `RouteFilterPanel` est à
  réutiliser si son état peut venir d'ailleurs que de l'URL ; l'état d'une modale reste local, la règle
  de l'URL vise les pages de liste.
- Valeurs par défaut : proximité du lieu de départ quand il est connu, revêtement selon la pratique du
  groupe (un groupe gravel voit aussi les parcours `MIXED`), vent du départ ramené à l'un des huit
  secteurs quand la météo est connue. Chaque valeur par défaut se retire d'un geste, et un résultat vide
  propose de les lever (`EmptyState`, variante filtrée).
- Tri par défaut : `LAST_USED` décroissant ; les autres tris restent offerts.
- Chaque carte montre la distance au départ de la sortie, la dernière utilisation ou « jamais utilisé »,
  et l'avertissement d'écart (§4.4).
- `view=COMPACT`, `excludeDeleted`, et toujours aucune requête tant que la modale est fermée.

### 4.3 La météo au départ

- Point : le lieu de départ, sinon le départ du parcours de la sortie, sinon rien. Instant : la date du
  formulaire dans le fuseau de la sortie (`wallTimeToInstant`, `rideZone`).
- Un hook lit le point d'accès du §3.1, relit tant que l'état est `UNAVAILABLE` (quelques essais
  espacés, puis arrêt), et ne demande rien tant que le point ou la date manquent. Les changements de
  date sont temporisés.
- Affichage sous les champs de date et de lieux, avec les composants de `components/weather/` ;
  `NOT_YET_AVAILABLE` dit quand la prévision ouvre.
- SSR : en édition, la requête part au premier rendu. Elle se déclare dans `pages/ride/rideFormData.ts`
  (préchargée, ou explicitement côté client seulement), sinon l'audit de préchargement la relève.

### 4.4 L'écart de départ et d'arrivée

- **[tranché]** Seuil de 500 m, avertissement non bloquant. Sans lieu d'arrivée, la sortie est supposée
  en boucle : l'arrivée du parcours est comparée au lieu de départ.
- Sans lieu de départ, rien n'est vérifié.
- Une fonction pure dans `frontend/src/lib/`, testée, appliquée au parcours **effectif** de chaque groupe
  (le sien, sinon celui de la sortie), sous l'aperçu du parcours et sur les cartes du sélecteur.
- Le backend ne refuse rien : c'est une aide à la saisie.

### 4.5 La pratique

Un `Select` facultatif par groupe dans `RideEditor` et `RideTemplateEditor`. Elle prérègle le revêtement
du sélecteur, le type du générateur et le profil du tracé. Affichage sur la carte du groupe **[proposé]**.

### 4.6 Tests et textes

- Vitest : la fonction d'écart, le sélecteur (valeurs par défaut, tri, résultat vide), le menu (entrées
  offertes selon l'état), le hook de météo.
- e2e : un fichier `frontend/e2e/ride-route-menu.e2e.ts`, chaque entrée du menu sur la pile e2e.
- Clés dans les deux catalogues, textes épicènes (`docs/BRANDING.md` §8.2 et §8.4).

## 5. Lot C : application (`MOB-199`)

La pratique du groupe seulement : client régénéré, `ride_form.dart`, `ride_template_form.dart`,
`ride_group_editor.dart` et l'éditeur de modèle, affichage sur le groupe si le site l'affiche. Le reste de
l'interface ne change pas. Test de widget ; Patrol si la suite couvre déjà l'éditeur de sortie.

## 6. Ordre et vérification

1. Lot A, puis `contract-first-api` (contrat et clients régénérés). Les tests backend sont lancés par le
   propriétaire.
2. Lots B et C en parallèle.
3. `./format.sh`, `pnpm check`, e2e sur la pile e2e, recette dans un navigateur de bureau et de téléphone,
   puis sur l'application.

## 7. Questions ouvertes

- Sens exact du secteur de vent d'un parcours (§2), dont dépend le préréglage par le vent du départ.
- Où sont stockés le départ et l'arrivée d'un parcours pour la ligne de liste (§3.3).
- Refus ou silence pour `sortBy=LAST_USED` demandé sans le droit (§3.2).
- Borne de fréquence de la météo en un point : la sienne, ou partagée avec une borne existante (§3.1).
- La pratique s'affiche-t-elle hors des formulaires, sur la carte du groupe et dans l'application (§4.5) ?
