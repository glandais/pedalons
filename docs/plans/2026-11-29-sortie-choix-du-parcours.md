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

## 8. Conception du lot A

Écrite le 29 novembre 2026 pour trois personnes qui codent sans refaire l'analyse : A1, A2 et A3 sont
indépendants (fichiers disjoints, sauf `application.properties`, `ErrorCode` et ce plan) et peuvent
avancer en parallèle. Chemins relatifs à `backend/src/main/java/fr/pedalons/` (code) et à
`backend/src/test/java/fr/pedalons/` (tests), sauf mention contraire. Les questions du §7 sur le lot A
sont tranchées ici : départ et arrivée sont des colonnes de `Route` (§8.2), `LAST_USED` sans droit est
refusé (§8.2), la borne de la météo est la sienne (§8.3).

### 8.0 Ce qui vaut pour les trois

- **[proposé]** Version du contrat `16.13.0` (`pedalons.api.version`, `application.properties` l. 138,
  aujourd'hui `16.12.2`) : tout est additif. Un seul des trois la monte (A1) ; les autres n'y touchent pas.
- **Tous les champs nouveaux des réponses sont `@Nullable` sans `required = true`** : facultatifs dans
  le contrat, donc ni les fixtures TypeScript (`frontend/src/dev/cardGallery/fixtures.ts`,
  `listGallery/listFixtures.ts`, les `*.test.tsx`) ni les constructeurs Freezed nommés du mobile ne
  cassent. Les requêtes gardent leurs constructeurs positionnels (surcharges d'arité, §8.1).
- **(lu) Ce que la régénération des clients casse quand même**, à corriger dans le commit de
  `contract-first-api` (ce n'est pas du lot B/C, c'est ce qui fait passer `pnpm typecheck` et
  `flutter analyze`) :
  1. `frontend/src/components/route/RouteFilterPanel.tsx` l. 87-91 : `Object.values(RouteSortBy)` puis
     `satisfies 'DISTANCE' | 'ELEVATION_GAIN' | 'HILLINESS' | 'DATE_TIME'` — `LAST_USED` fait échouer le
     typecheck. Retirer `LAST_USED` de la liste (la page des parcours ne l'offre pas : 400 pour un
     membre) ; idem `frontend/src/hooks/filters/routeFilters.ts` l. 60 (`z.enum(RouteSortBy)` accepterait
     `?sortBy=LAST_USED` dans l'URL : l'exclure, la valeur retombe sur le défaut par `.catch`).
  2. `frontend/src/lib/axiosInstance.ts` l. 233 construit `errors.api.${code}` d'un `ErrorCode` : le code
     nouveau d'A3 exige `errors.api.DEPARTURE_WEATHER_RATE_LIMITED` dans `fr` et `en` (« Trop de demandes
     de météo. Réessayez dans quelques minutes. » / « Too many weather requests. Try again in a few
     minutes. »).
  3. `mobile/lib/features/routes/presentation/widgets/route_filter_sheet.dart` l. 487 boucle sur
     `RouteSortBy.$valuesDefined` : sans filtre, `LAST_USED` apparaît dans la feuille de tri, sans
     libellé, et vaut un 400 à un membre. L'exclure. Aucun `switch` exhaustif sur `RouteSortBy` ni sur
     `ErrorCode` côté mobile (lu).
- **Tests backend** : autorisés dans cette session ; après chaque passage, `git status contracts/` doit
  rester propre.
- **(lu, vérifié le 29 novembre 2026)** Hibernate 7 accepte une sous-requête corrélée dans `ORDER BY`,
  avec `nulls first`, et `greatest(...)` de deux sous-requêtes scalaires, en `select` comme en
  `order by` : une sonde jetable lancée sur la base de test (`select te from Route te left join fetch
  te.team … order by greatest((select max(…) …), (select max(…) …)) desc nulls first, te.id desc`, puis
  la même expression en projection) a passé l'analyse HQL et l'exécution PostgreSQL. Pas d'alternative à
  prévoir.

### 8.1 Brief A1 — pratique du groupe

**Énumération.** `enums/Practice.java` **[tranché : valeurs ; proposé : nom]** :
`public enum Practice { ROAD, GRAVEL, MTB }`, Javadoc « What a ride group rides — road, gravel, mountain
bike (docs/LEDGER_*.md API-232). Distinct from RouteGeneratorType on purpose: a group does not depend on
the generator; a client maps one to the other. ». Aucun nom en collision dans les clients générés (lu).

**Migration** `src/main/resources/db/migration/V97__ride_group_practice.sql` (tables lues :
`ride_groups` pour `RideGroup`, `ride_template_groups` pour `RideTemplateGroup`) :

```sql
-- docs/LEDGER_*.md API-232 (plan docs/plans/2026-11-29-sortie-choix-du-parcours.md §3.4, §8.1):
-- the practice of a ride group and of a template group. Nullable without default: the previous
-- release neither reads nor writes it during the start-first deploy.
alter table ride_groups
  add column practice varchar(16) check (practice in ('ROAD', 'GRAVEL', 'MTB'));
alter table ride_template_groups
  add column practice varchar(16) check (practice in ('ROAD', 'GRAVEL', 'MTB'));

-- docs/LEDGER_*.md API-232, plan §8.2: RouteSortBy.LAST_USED and RouteDto.lastUsedAt look a route's
-- rides up by route_id, through the ride's own route and its groups'. Neither column had an index.
create index idx_team_entities_route on team_entities (route_id) where route_id is not null;
create index idx_ride_groups_route on ride_groups (route_id) where route_id is not null;
```

Les deux index servent A2 mais vivent ici pour n'avoir qu'une migration ; A2 ne crée pas de `V98`.
Partiels, donc absents des `@Index` des entités (précédents : `V71`, `V91`). La contrainte `check` est
relue par `schema/EnumCheckConstraintsTest`.

**Entités.** Dans `domain/ride/RideGroup.java` et `domain/ridetemplate/RideTemplateGroup.java`, après
`maxParticipants` :

```java
/** What the group rides, when the organiser said so (docs/LEDGER_*.md API-232). Null: not said. */
@Enumerated(EnumType.STRING)
@Column(name = "practice", length = 16)
@Nullable
private Practice practice;
```

**Requêtes.**
- `dto/rides/request/GroupRequest.java` : composant **dernier** `@Nullable @Schema(description = "What
  the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it, like
  averageSpeed.") Practice practice`. Garder la surcharge à six arguments (elle passe désormais
  `null, null`) et **ajouter** une surcharge à sept arguments `(id, name, time, averageSpeed,
  maxParticipants, routeSlug, leaderId)` qui passe `practice = null` : l'ancienne forme canonique, au cas
  où un test l'appelle positionnellement. Le `@Builder` couvre le reste.
- `dto/ridetemplates/request/RideTemplateGroupRequest.java` : même composant, dernier. Pas de surcharge
  (lu : construit par builder seulement, `RideTemplateServiceTest`).

**Sémantique d'un champ absent [proposé].** Absent = `null` = aucune pratique, mise à jour comprise :
c'est ce que font `averageSpeed` et `maxParticipants` (lus : `RideService.setProperties` l. 332-333,
`RideTemplateService` l. 117 et 160). Conséquence acceptée : un client qui ne connaît pas encore le champ
(site avant le lot B, application installée) efface la pratique en enregistrant la sortie ; le mobile est
republié avec le backend, et personne ne peut en poser une avant les lots B et C. Idem au rejeu d'une
migration biketeam (`BiketeamMigrationService` l. 1177, builder sans `practice`) : biketeam n'en a pas.

**Écritures** (toutes les copies trouvées par `setAverageSpeed` / `getMaxParticipants`, lues) :
- `service/ride/RideService.setProperties` (l. 317-339, appelée par la création et la mise à jour) :
  `group.setPractice(groupRequest.practice());` à côté de `setAverageSpeed`.
- `service/ridetemplate/RideTemplateService.createTemplateGroup` (l. 114) et la branche « groupe
  existant » de `updateTemplate` (l. 158-163) : `setPractice(groupRequest.practice())`.
- **(lu) Il n'existe ni duplication de sortie ni création de sortie depuis un modèle côté backend** : le
  client préremplit le formulaire à partir de `RideTemplateDto` (`RideService` l. 289-291 ; site
  `frontend/src/pages/ride/CreateRidePage.tsx`, mobile `mobile/lib/features/rides/domain/ride_form.dart`).
  « Une sortie créée depuis un modèle reprend la pratique » (§3.4) se fait donc dans ces deux
  préremplissages, aux lots B et C.
- `service/migration/BiketeamMigrationService` l. 1038 (`new RideTemplateGroup`) : rien, `null`.

**Lectures.**
- `dto/rides/response/RideGroupDto.java` : composant **dernier** `@Nullable @Schema(description = "What
  the group rides, when the organiser said so; absent otherwise.") Practice practice`. Dans `from(...)` :
  `group.getPractice()` ; dans `fromRow(...)` : `row.practice()`.
- `repository/ride/RideGroupRepository.findGroupRows` (l. 112) : ajouter `, g.practice` **à la fin** du
  `select` (colonne `row[24]`, aucun indice décalé), et `@Nullable Practice practice` en **dernier**
  composant de `GroupRow` (l. 197), construit par `(Practice) row[24]`. C'est le chemin des lignes de
  liste (`ParticipationLookup` l. 98-122, le groupe où l'appelant est inscrit).
- `dto/ridetemplates/response/RideTemplateGroupDto.java` : composant dernier, `group.getPractice()`.
- **[proposé]** `dto/users/export/ContentExport.java` : `RideGroupEntry` et `RideTemplateGroupEntry`
  gagnent `@Nullable String practice` (`g.getPractice() == null ? null : g.getPractice().name()`, comme
  les autres énumérations de l'export) : l'export RGPD reste complet.
- **Pas** dans `RideGroupSummaryDto` (agenda, cartes de liste) : rien ne l'y affiche **[proposé]**.

**Couleur.** `contracts/brand-colors.yaml` n'est touché qu'au lot B, si la pastille est retenue (§4.5).

**Tests** — nouvelle classe `api/rides/RideGroupPracticeTest extends AbstractResourceTest` (sorties et
modèles, pour ne pas alourdir `RideResourceTest`) :
1. `createRide_storesEachGroupsPractice` : POST d'une sortie à deux groupes, `GRAVEL` et sans pratique →
   le détail (`GET …/rides/{slug}`) rend `groups[0].practice == "GRAVEL"` et rien sur `groups[1]`.
2. `updateRide_absentPracticeClearsIt` : PUT du même groupe (`id` repris) sans `practice` → absente ;
   PUT avec `MTB` → `MTB`.
3. `unknownPractice_isRefused` : `"practice": "BMX"` → 400.
4. `registeredGroupRow_carriesThePractice` : un membre inscrit au groupe `ROAD` lit la liste des
   publications de l'équipe (celle qui passe par `ParticipationLookup`) → la ligne porte le groupe avec
   `practice == "ROAD"`.
5. `template_createAndUpdateCarryThePractice` : POST puis PUT d'un modèle (`…/ride-templates`) ; la
   réponse et le `GET` rendent la pratique, un PUT sans elle l'efface.

À lancer : `RideGroupPracticeTest`, `EnumCheckConstraintsTest`, `RideResourceTest`,
`RideTemplateResourceTest`, `RideTemplateServiceTest`, `ParticipantListQueryCountTest`.

### 8.2 Brief A2 — la ligne de liste des parcours

**Départ, arrivée, vent (§3.3).** (lu) `Route.start`, `Route.end` (`geometry(Point,4326)`, colonnes
`start` / `end` de `team_entities`, celles de la recherche de proximité) et `Route.windDirection` sont des
colonnes de l'entité déjà chargée : aucune requête de plus. `dto/routes/response/RouteDto.java`, quatre
composants ajoutés **après `permissions`** :

```java
@Nullable @Schema(implementation = GeoJsonPoint.class, description = "First point of the route")
    Point<G2D> start,
@Nullable @Schema(implementation = GeoJsonPoint.class, description = "Last point of the route")
    Point<G2D> end,
@Nullable @Schema(description = "Compass sector the wind is estimated to blow from for this route"
    + " (WindEstimator); absent when it cannot be estimated (out-and-back, too few points)")
    WindDirection windDirection,
@Nullable @Schema(description = "When the latest ride using this route leaves — its own route or one"
    + " of its groups', drafts and cancelled ones included, deleted ones and trip stages not; may be"
    + " ahead of now. Only sent to the organisers and administrators of the route's team and to"
    + " platform admins: absent for anyone else, and absent for a route no ride uses.")
    Instant lastUsedAt
```

Même représentation que `RouteDetailDto` (l. 57-58 : `Point<G2D>` et `@Schema(implementation =
GeoJsonPoint.class)`, sérialisé `{type: "Point", coordinates: [lon, lat]}`), présents en `FULL` et en
`COMPACT` (`view` ne touche que `MediaDto`). (lu) `WindEstimator` : « the compass sector the wind is
estimated to blow from » ; le sens du préréglage reste une question du lot B (§7).

**`RouteDto.from`.** Garder les deux surcharges actuelles (6 et 7 arguments), qui délèguent avec
`RouteLastUses.NONE`, et ajouter la forme complète :

```java
public static RouteDto from(Route route, AssetService assetService, CommentCounts commentCounts,
    ContentTags tags, RouteGpsSyncStatuses gpsSync, ContentPermissions permissions,
    @Nullable ListViewMode view, RouteLastUses lastUses)
```

qui remplit `route.getStart()`, `route.getEnd()`, `route.getWindDirection()`,
`lastUses.forRoute(route.getId())`. Appelants (lus) : `RouteService.createRoute` (l. 499) et
`updateRoute` (l. 748), inchangés — pas de `lastUsedAt` dans une réponse d'écriture, comme
`gpsSyncStatuses` ; `dto/trips/response/TripStageDto` (l. 110), inchangé — la route d'une étape reçoit
départ, arrivée et vent, pas `lastUsedAt` ; `RouteService.getRoutesWithTeamIds`, seul à passer un vrai
`RouteLastUses`. `DeviceRouteDto`, `GeneratedRouteDto`, `RouteDetailDto` sont d'autres types : non
concernés.

**L'expression, écrite une fois.** Nouvelle classe `repository/route/RouteLastUse.java` :

```java
/** The date of the latest live ride using a route, as HQL (docs/LEDGER_*.md API-232). */
public final class RouteLastUse {
  private RouteLastUse() {}

  /** For the route bound to {@code alias}; null when no live ride uses it. */
  public static String of(String alias) {
    return "greatest("
        + "(select max(lu_r.dateTime) from Ride lu_r where lu_r.route.id = " + alias + ".id"
        + " and lu_r.deleted = false),"
        + " (select max(lu_g.ride.dateTime) from RideGroup lu_g where lu_g.route.id = " + alias
        + ".id and lu_g.ride.deleted = false))";
  }
}
```

- `from Ride` porte le discriminant : les sorties seules, ni voyages ni étapes **[tranché]**. Tous
  statuts, brouillons et annulées compris **[tranché]** ; supprimées exclues.
- La date est celle de la sortie (`dateTime`), aussi pour un groupe, pas son `startAt` **[proposé]** :
  « la sortie la plus récente », une date par sortie.
- `greatest` de PostgreSQL ignore un `null` : le résultat n'est nul que si les deux le sont.
- Ni équipe ni domaine dans les sous-requêtes : (lu) `RideService.routesOf` ne cherche les parcours
  d'une sortie que dans son équipe, une sortie ne roule jamais le parcours d'une autre.
- Les index partiels de `V97` (§8.1) servent les deux sous-requêtes.

**Le tri.** `enums/RouteSortBy.java` : `LAST_USED(null)`, `field` devient `@Nullable` (Javadoc : « Not a
column: RouteRepository orders by RouteLastUse »). (lu) `getField()` n'est lu que par `RouteRepository`.
Dans `RouteRepository.andSpecific` (l. 211-221), le bloc du tri devient :

```java
if (query.sortBy() != null) {
  SortDirection dir = query.sortDir() != null ? query.sortDir() : SortDirection.DESC;
  String d = dir.name().toLowerCase();
  String key =
      query.sortBy() == RouteSortBy.LAST_USED
          // Never used first when descending, last when ascending (plan §3.2).
          ? RouteLastUse.of("te") + " " + d
              + (dir == SortDirection.DESC ? " nulls first" : " nulls last")
          : query.sortBy().getField() + " " + d;
  pedalonsQuery = pedalonsQuery.order(key + ", te.id " + d);
}
```

`DESC` : jamais utilisés d'abord, puis du plus récent au plus ancien ; `ASC` : du plus ancien au plus
récent, jamais utilisés à la fin ; `te.id` départage dans le même sens. Aucun paramètre lié, donc
`order(String)` suffit. (lu) `countMatching` appelle `noOrder()` (`TeamEntityRepository` l. 119), et
`/routes/count`, les tuiles et `bounds` ne prennent pas `sortBy` (`RouteFilterParams`,
`aggregateQuery`) : rien à changer pour eux.

**Le champ, une requête par page.**
- `RouteRepository.findLastUses(Long domainId, Collection<Long> routeIds)` → `Map<Long, Instant>` :
  `"select rt.id, " + RouteLastUse.of("rt") + " from Route rt where rt.id in (:ids) and
  rt.team.domain.id = :domainId"`, lignes à date nulle omises. Une requête, aucune pour une liste vide.
- `dto/routes/response/RouteLastUses.java` (à côté de `CommentCounts`) : `public record
  RouteLastUses(Map<Long, Instant> byRoute)`, `NONE = new RouteLastUses(Map.of())`, `@Nullable Instant
  forRoute(Long id)`.
- `service/route/RouteLastUseLookup.java` (`@ApplicationScoped`, Javadoc « It costs a page, not a row »
  comme `TagLookup`) : `public RouteLastUses forPage(List<Route> routes, CallerRoles caller)` garde les
  parcours dont `caller.platformAdmin() || caller.moderates(route.getTeam().getId())` ; aucun → `NONE`
  sans requête ; sinon `findLastUses(pedalonsContext.getDomainId(), ids)`. La règle est par ligne : sur
  la liste transverse, seules les lignes des équipes que l'appelant organise ou administre la reçoivent.
- `RouteService.getRoutesWithTeamIds` (l. 1056) : après `permissions`, `RouteLastUses lastUses =
  routeLastUseLookup.forPage(routes.items(), permissions.caller());` puis la forme complète de
  `RouteDto.from`. Vaut aussi pour `listTeamSection` (tableau de bord) : une requête constante de plus
  pour un modérateur.

**Le refus.** **[proposé, retenu]** 400 plutôt que silence (§7) : un tri ignoré en silence donnerait au
site une liste dans un autre ordre que celui qu'il croit. Dans `RouteService` :

```java
private static void refuseLastUsed(RouteSearchParams params) {
  if (params.sortBy() == RouteSortBy.LAST_USED) {
    throw new ValidationException(
        ErrorCode.VALIDATION,
        new ErrorValidationDetails(List.of(new FieldError("sortBy",
            "LAST_USED is only offered on a team's list, to its organisers and administrators"))),
        null);
  }
}
```

(forme lue de `RouteGeneratorService.engineRequest` l. 200 ; `ValidationException` → 400,
`{code: VALIDATION, errorDetails.errors[0].field: "sortBy"}`).
- `getRoutes` : seulement si `params.sortBy() == LAST_USED`, `CallerRoles caller =
  memberNamesVisibility.callerRoles(team.getId())` (une requête pour un membre, aucune pour un admin de
  plateforme), puis refus sauf `caller.platformAdmin() || caller.moderates(team.getId())`. Les autres
  tris ne paient rien.
- `getAllRoutes` : `refuseLastUsed(params)` toujours.
- `dto/routes/request/RouteListParams.java` l. 30 : description « Sort by field (DISTANCE,
  ELEVATION_GAIN, HILLINESS, DATE_TIME, LAST_USED — the last one on a team's list only, for its
  organisers and administrators and platform admins: 400 otherwise) ».

**Tests.**
- Nouvelle classe `api/routes/RouteLastUsedResourceTest extends AbstractResourceTest` (fixture lue :
  user1 administre team1, user2 l'organise, user3 en est membre, user4 non ; `dataService.createRoute`,
  `createRide`, `createRideGroup`, `setRideRoute`, `setRideGroupRoute`, `deleteRide`, et la route d'une
  étape, `TestDataService` l. 493-560) :
  1. `lastUsedAt_isTheLatestRideOfItsOwnRouteOrAGroups` : parcours A roulé par une sortie à J-10 (sa
     route) et par un groupe d'une sortie à J-3 → `lastUsedAt` = J-3 ; B jamais utilisé → absent ; un
     brouillon à J-1 sur C compte ; une sortie supprimée à J+2 sur A ne compte pas ; une étape de voyage
     sur D ne compte pas (absent).
  2. `lastUsedAt_onlyForModerators` : user1, user2 et un admin de plateforme le reçoivent ; user3, user4
     et l'anonyme non (clé absente), en `FULL` comme en `COMPACT`.
  3. `sortByLastUsed_neverUsedFirstThenLatest` : `sortBy=LAST_USED` (DESC par défaut) → jamais utilisés
     d'abord (par `id` décroissant), puis J-1, J-3, J-10 ; `sortDir=ASC` → J-10, J-3, J-1 puis les
     jamais utilisés (par `id` croissant) ; pages `size=2` sans doublon ni trou.
  4. `sortByLastUsed_refused` : user3 et user4 → 400 `VALIDATION`, champ `sortBy` ; `GET
     /api/routes?sortBy=LAST_USED` → 400 même pour user1 ; `GET …/routes/count?sortBy=LAST_USED` → 200
     (paramètre inconnu de ce point d'accès, ignoré comme aujourd'hui).
  5. `listRow_carriesStartEndAndWind` : `start.type == "Point"`, coordonnées égales à celles du détail,
     idem `end`, `windDirection` égal à celui de l'entité, en `FULL` et en `view=COMPACT`.
- `api/routes/RouteQueryCountTest` : `listTeamRoutes_lastUsed_costDoesNotScaleWithRowCount` — chaque
  parcours roulé par une sortie et par le groupe d'une autre ; non vide (`routes.lastUsedAt` tous
  renseignés pour user1) ; `assertFlatQueryCount(..., asUser1(), "/api/teams/" + team1Slug +
  "/routes?sortBy=LAST_USED")`, et la même chose sans `sortBy` (le champ seul).
- À lancer : `RouteLastUsedResourceTest`, `RouteQueryCountTest`, `RouteResourceTest`,
  `AllRouteResourceTest`, `RouteCompactViewTest`, `RouteCountResourceTest`, et le test de requêtes du
  tableau de bord de l'équipe s'il existe.

### 8.3 Brief A3 — la météo en un point

**Point d'accès.** Nouvelle ressource `api/weather/TeamWeatherResource.java` :
`@Path("/api/teams/{teamSlug}/weather")`, `@Produces(MediaType.APPLICATION_JSON)`,
`@RolesAllowed("user")`, `@Tag(name = "Weather", description = "Forecasts read from the server's cache")`.

```java
@GET
@Path("/departure")
@Operation(operationId = "getDepartureWeather", summary = "Get the weather at a point and time", ...)
public Response getDepartureWeather(
    @PathParam("teamSlug") String teamSlug,
    @QueryParam("lat") @NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,
    @QueryParam("lon") @NotNull @DecimalMin("-180") @DecimalMax("180") Double lon,
    @QueryParam("at") @NotNull String at,
    @Context Request request)
```

`at` lu par `QueryInstants.parse` (400 `BAD_REQUEST` s'il est mal formé, comme le calendrier) ; les
contraintes de `lat` et `lon` donnent le 400 `VALIDATION` habituel (forme lue :
`TeamResource.getTeamTimezone`). Réponses documentées : 200, 304, 400, 401, 403, 404, 429. En-têtes
**(lu, `GpxPreviewResource.getPreviewWeather` l. 277-292)** : `etag == null` → 200 et `Cache-Control:
no-store` ; sinon `EntityTag` faible, `request.evaluatePreconditions` (304), `Cache-Control: private,
no-cache`.

**Réponse [proposé].** Plutôt qu'un `availableFrom` glissé dans `DepartureWeatherDto` (vide dans les
lectures de sortie et d'étape, qui le portent déjà au niveau du dessus), une enveloppe à l'image de
`RideWeatherDto`, `dto/weather/response/PointWeatherDto.java` :

```java
public record PointWeatherDto(
    @Nullable @Schema(description = "For NOT_YET_AVAILABLE: when the forecast opens, seven days"
        + " before 'at'") Instant availableFrom,
    @Schema(required = true, description = "The forecast at the point at 'at'. OK and STALE carry"
        + " conditions; UNAVAILABLE: the server has asked for it, read again a few seconds later;"
        + " NOT_YET_AVAILABLE beyond seven days; OUT_OF_RANGE for an instant already past.")
        DepartureWeatherDto departure,
    @Schema(required = true, description = "The credit the forecast's licence asks for")
        WeatherAttributionDto attribution)
```

et `dto/weather/response/PointWeatherAnswer.java` : `record PointWeatherAnswer(PointWeatherDto body,
@Nullable String etag)`, comme `RideWeatherAnswer`. `DepartureWeatherDto` ne change pas. Attribution :
`new WeatherAttributionDto(OpenMeteoGateway.ATTRIBUTION_NAME, OpenMeteoGateway.ATTRIBUTION_URL)` (lu,
`RideService.getWeather`) : la licence la demande partout où la prévision s'affiche.

**Service** `service/weather/PointWeatherService.java` (`@ApplicationScoped`, sans `@Transactional` :
`WeatherPlanner.upsert` ouvre ses propres transactions, et aucune ligne de `weather_cells` ne doit rester
verrouillée pendant la lecture — `WeatherPlanner.plan`, API-100) :

```java
@CheckAccess(entityType = EntityType.RIDE, action = ActionType.CREATE)
public PointWeatherAnswer departure(String teamSlug, double lat, double lon, Instant at)
```

- **Droits (lu).** `RideAccessChecker` : `CREATE → teamRole != null && teamRole.isOrganizer()`, refusé
  quand le module des sorties ou des parcours est coupé ; `SecurityVerifier` (l. 55) laisse passer
  l'admin de plateforme. L'équipe est celle de `teamSlug` dans le domaine de la requête (le contexte du
  `@CheckAccess`, puis `teamService.getTeam`) : 404 pour une équipe d'un autre domaine. Le cache est
  global (lu, `fr.pedalons.domain.weather`) : rien d'autre à filtrer, et la réponse ne porte aucune
  donnée d'équipe.
- **Cellule.** `CellKey.of(lat, lon)` : la cellule de départ, sans tranche d'altitude, celle que
  `RideWeatherPlans` prend pour le lieu de rendez-vous (lu, Javadoc de `CellKey`) ; la sortie publiée
  ensuite reprend la même ligne.
- **Déroulé**, `now = Instant.now()` :
  1. `at.isBefore(now)` → `OUT_OF_RANGE` (`DepartureWeather.of`), sans lecture, demande ni décompte.
  2. `RideWeatherCalculator.isBeyondHorizon(at, now)` → `NOT_YET_AVAILABLE`, `availableFrom =
     RideWeatherCalculator.availableFrom(at)`, sans lecture, demande ni décompte **[tranché]**.
  3. `guard.admit(pedalonsContext.getDomainId(), pedalonsContext.getUser().getId())` : seules les
     lectures du cache comptent **[proposé]**.
  4. `CellSeries series = seriesLoader.load(Set.of(key), at, at).getOrDefault(key, CellSeries.EMPTY)`,
     puis `DepartureWeather d = RideWeatherCalculator.departure(series, at, now)` (`UNAVAILABLE` sans
     heure proche ou sans récupération, `STALE` selon `WeatherRefreshPolicy.isStale`, sinon `OK` ; lever
     et coucher du soleil compris).
  5. `d.status()` vaut `UNAVAILABLE` ou `STALE` → `planner.requestPoint(key, at)` **[tranché : demande,
     puis relecture par le client]**. Rien pour `OK`.
  6. `etag = status == UNAVAILABLE ? null : WeatherEtag.of(objectMapper, body)`.
- **Décisions pures extraites**, testées sans conteneur : `static @Nullable PointWeather beforeRead(Instant
  at, Instant now)` (étapes 1-2 ; `null` = lire le cache) et `static boolean needsDemand(WeatherStatus
  status)` (étape 5), avec `record PointWeather(DepartureWeather departure, @Nullable Instant
  availableFrom)` dans `service/weather/`.

**Planificateur.** Dans `WeatherPlanner`, sur le modèle de `requestPreview` / `planPreview` :

```java
/** The cell of one point at one instant (API-232). Public for the tests, without the guard of requestPoint. */
public void planPoint(CellKey key, Instant at, Instant now) {
  upsert(Map.of(key, at), now, true);
}

/** Asks for a point's cell when GET …/weather/departure reads it missing or stale. Never fails; nothing when the fetch worker is off. */
public void requestPoint(CellKey key, Instant at) {
  if (!fetchWorker.isEnabled()) {
    return;
  }
  try {
    planPoint(key, at, Instant.now());
  } catch (Exception e) {
    LOG.warnf(e, "Weather demand of a point failed");
  }
}
```

`keepNearer = true` : un passage plus proche, écrit par une passe récente (une sortie publiée au même
endroit), n'est pas repoussé (`recentNeed`, API-211). Une cellule nouvelle naît due tout de suite
(`upsertDemand` : `next_refresh_at = now`), et le travailleur, chaque minute, la récupère tant que la
demande a moins de vingt minutes (`DEMAND_FRESHNESS`) : la relecture du site, quelques secondes à une
minute plus tard, trouve `OK`. La demande n'est rattachée à rien ; la passe suivante ne la réécrit pas
(§3.1).

**Borne de fréquence [proposé].** Classe propre `service/weather/DepartureWeatherGuard.java`, copie de
`service/route/network/RouteGeneratorGuard` (fenêtre glissante Caffeine par `domainId + ":" + userId`,
même fabrique `of(max, minutes, clock)` pour les tests, `clear()`, `setClockForTest`) — pas d'extraction
commune, pour ne pas toucher au générateur dans ce lot. Clés
`pedalons.weather.departure.rate.max-per-window=60` et
`pedalons.weather.departure.rate.window-minutes=15`, dans `application.properties` après le bloc
`pedalons.weather.*` (l. ~513). Au-delà : `TooManyRequestsException(ErrorCode.DEPARTURE_WEATHER_RATE_LIMITED,
retrySeconds)` → 429 et `Retry-After` ; valeur nouvelle de `dto/error/ErrorCode.java` après
`ROUTE_GENERATOR_BUSY`, Javadoc « The caller asked for the weather at a point too often (60 per 15
minutes) — HTTP 429 with a Retry-After (docs/LEDGER_*.md API-232). ». Soixante lectures par quart d'heure
laissent une quinzaine de changements de lieu ou de date avec trois relectures chacun ; le site
temporise (§4.3).

**Tests.**
- `api/weather/TeamWeatherResourceTest extends AbstractResourceTest` : `@InjectMock OpenMeteoGateway
  gateway` (`isEnabled()` faux par défaut, vrai là où une demande est attendue ; passerelle et
  disjoncteur simulés comme `GpxPreviewWeatherResourceTest` l. 66-79), `@Inject DepartureWeatherGuard
  guard` remis à zéro dans `setUp`, cellules semées par `WeatherTestFixtures.seedCell` sur
  `CellKey.of(LYON_LAT, LYON_LON)` (lu, l. 127), `at` = demain 9 h UTC.
  1. `rights` : anonyme 401 ; user3 (membre) et user4 (hors équipe) 403 ; user2 et user1 200 ; un admin
     de plateforme 200 ; équipe inconnue 404 ; équipe aux sorties coupées 403 pour user1.
  2. `validation` : `lat=91`, `lon=-181`, `lat` absent, `at` absent → 400 `VALIDATION` ;
     `at=demain` → 400 `BAD_REQUEST`.
  3. `past_isOutOfRange` et `beyondSevenDays_isNotYetAvailable` : le statut, `availableFrom == at - 7 j`
     pour le second, et **aucune** ligne `weather_cells` créée (`WeatherTestFixtures.cell` nul).
  4. `freshCell_isOk` : cellule récupérée il y a dix minutes, heures autour de `at` → `OK`, `conditions`,
     `sunrise` et `sunset`, en-têtes `ETag` et `private, no-cache` ; la même requête avec
     `If-None-Match` → 304.
  5. `staleCell_isStaleAndAskedAgain` : cellule récupérée il y a deux jours, demande ancienne → `STALE`
     avec `conditions`, et `last_demand_at` / `nearest_need_at` réécrits.
  6. `missingCell_isUnavailableAndAskedFor` : `isEnabled` vrai, pas de cellule → `UNAVAILABLE`,
     `Cache-Control: no-store`, pas d'`ETag` ; la cellule existe ensuite, `nearest_need_at == at`,
     `next_refresh_at <= now`, `fetched_at` nul ; puis `worker.fetchDue()` et relecture → `OK`.
  7. `workerOff_asksForNothing` : `isEnabled` faux → `UNAVAILABLE`, aucune cellule.
  8. `rateLimit` : soixante lectures de user1 → 200, la 61ᵉ → 429, `Retry-After`, `code ==
     DEPARTURE_WEATHER_RATE_LIMITED` ; user2 → 200. Un `at` passé ne compte pas (soixante et une
     lectures passées, puis une lecture du cache → 200).
- `service/weather/DepartureWeatherGuardTest` : sur le modèle de `RouteGeneratorGuardTest` (fenêtre,
  horloge, clés domaine et compte séparées).
- `service/weather/PointWeatherServiceTest` (JUnit pur) : `beforeRead` (passé ; à l'instant même ;
  sept jours pile, pas au-delà ; sept jours et une seconde, au-delà) et `needsDemand`.
- `service/weather/WeatherPlannerTest` : `planPoint_createsTheCellDueNow` et
  `planPoint_keepsANearerRecentNeed` (une passe `plan` d'une sortie publiée partant avant `at` sur la même
  cellule, puis `planPoint` : `nearest_need_at` reste celui de la sortie).
- À lancer : ces quatre classes, `GpxPreviewWeatherResourceTest`, `RideWeatherResourceTest`,
  `ArchitectureTest` (la méthode de service porte `@CheckAccess`).

### 8.4 Ce qui reste ouvert après cette conception

- Le sens du secteur de vent pour le préréglage du sélecteur (§7, lot B) : `WindEstimator` donne « the
  sector the wind is estimated to blow from » à partir du vent de face dominant ; à trancher en écrivant
  le §4.2, pas au lot A.
- `lastUsedAt` peut tomber dans le futur (une sortie prévue) : au site de dire « prévue le … » ou
  « utilisée le … » selon la date (lot B).
- Le préremplissage de la pratique depuis un modèle est côté client (lots B et C, §8.1).

## 9. Décisions du lot B

Prises le 29 novembre 2026, avant de coder le site ; elles ferment les questions du §7 et du §8.4.

- **Revêtement à plusieurs valeurs [tranché]** : `surfaceType` se répète sur la liste des parcours
  (contrat `16.14.0`). Un groupe gravel prérègle `GRAVEL` et `MIXED` en une requête ; le sélecteur garde
  donc une liste dans son état local, pas le champ à une valeur de `RouteFilters`.
- **Sens du vent [tranché, lu]** : `Route.windDirection` est la direction dans laquelle le parcours part
  depuis son départ (vcyclist `dominantHeadwindDirection` : l'opposé de la direction moyenne de la
  sortie, puis `WindEstimator.findDirectionFromVector`, qui garde le secteur opposé à ce vecteur). C'est le
  secteur d'où souffle le vent de face à l'aller, et qui pousse au retour. Le préréglage prend donc
  `conditions.wind.compass` du départ **tel quel**, sans inversion. Libellé de la puce : « Retour vent de
  dos (vent d'ouest) ».
- **Couleur de la pratique [tranché]** : les familles du revêtement du même nom (`ROAD` gris, `GRAVEL`
  orange, `MTB` vert), en doux, dans `contracts/brand-colors.yaml` (`PRACTICE_COLORS`, `PracticeTone`).
- **Affichage de la pratique [tranché]** : pastille dans l'en-tête du groupe du formulaire de sortie et de
  modèle, et sur le détail (carte du groupe de la page de la sortie, page du groupe), qui lisent
  `RideGroupDto`. Pas sur les cartes de liste ni dans l'agenda : `RideGroupSummaryDto` ne change pas.
- **Préréglages de la pratique [tranché]** : revêtement du sélecteur `ROAD` → `ROAD`, `GRAVEL` →
  `GRAVEL` + `MIXED`, `MTB` → `MTB` ; type du générateur de même nom ; profil du planificateur
  (`RouterProfile`) `ROAD` → `FASTBIKE`, `GRAVEL` → `GRAVEL`, `MTB` → `MTB`.
- **`lastUsedAt` [tranché]** : « Prévu le … » quand la date est à venir, sinon « Utilisé le … » ; jamais
  « Dernière sortie », le champ comptant brouillons et sorties annulées.
