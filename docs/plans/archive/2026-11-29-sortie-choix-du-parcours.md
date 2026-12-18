# Formulaire de sortie : météo au départ, choix du parcours, pratique du groupe

> **Archivé le 18 décembre 2026.** Exécuté, recette close le 9 décembre 2026 — `API-232`, `WEB-232`, `MOB-199` ; le formulaire du site a depuis été remplacé par la feuille de sortie (`WEB-256`).

Écrit le 29 novembre 2026. **État : exécuté.** Ledger `API-232` (contrat et backend),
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
-- docs/LEDGER_*.md API-232 (plan docs/plans/archive/2026-11-29-sortie-choix-du-parcours.md §3.4, §8.1):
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

## 10. Conception du lot B

Écrite le 29 novembre 2026 pour des personnes qui codent en parallèle sans refaire l'analyse. Chemins
relatifs à `frontend/src/` sauf mention contraire. Maquette validée : `Main`, `Menu`, `Picker`,
`PickerEmpty` et `Weather` (fichiers `.dc.html` de la session de conception) ; quand elle diffère du §9,
le §9 gagne (la puce de vent dit « Retour vent de dos (vent d'ouest) », pas « Adapté au vent d'ouest »).

### 10.0 Ce qui a été lu, et ce qui en découle

- **(lu)** `components/ride/RideEditor.tsx` : un `Target` (`ride` | `group` + index) partagé par
  `RoutePickerModal` et `CreateRouteModal` ; `useGetPlace` du lieu de départ seulement ; `useGetRoute` du
  parcours de la sortie (`rideRoute.data.start`) ; `useRoutesBulk(…, geometry: false)` pour les groupes ;
  `rideZone` (`useLastKnown` du fuseau résolu), `wallTimeToInstant`.
- **(lu)** `components/route/RoutePickerModal.tsx` : recherche temporisée, `useListRoutes` avec
  `excludeDeleted: true` et `enabled: isOpen` ; `TripEditor` est l'autre appelant.
- **(lu)** `components/route/RouteFilterPanel.tsx` : son état est un `RouteFilters` à un seul
  `surfaceType` (l'URL de la page des parcours). **Il n'est pas réutilisé** : le §9 garde une liste de
  revêtements dans l'état local du sélecteur. Ses clés de libellé le sont.
- **(lu)** `components/route/CreateRouteModal.tsx` ne relaie rien de ce que `RouteEditor` accepte
  (`initialGpxFile`, `initialDraw`, `initialGenerated`) ; `RouteEditor` lit ses props initiales dans des
  `useState` : le `Modal` de Mantine démonte son contenu fermé, donc chaque ouverture repart d'elles.
- **(lu)** `pages/route/CreateRoutePage.tsx` : `surfaceType = SurfaceType[generated.type]` quand une
  proposition est transmise ; `hooks/useRouteEditorHandoff.ts` lit l'état d'historique, sans objet ici.
- **(lu)** `components/routeGenerator/RouteGeneratorModal.tsx` : état local `INITIAL` (distance,
  découverte), aucun départ, arrivée ni type ; `RouteGeneratorPanel` lit `params.start`/`params.end` en
  chaînes `"lat,lng"` (`lib/routeGenerator.ts`, `pointToParam`) et `params.type` (sinon le type dominant
  de l'équipe, `useGeneratorTypeCounts`).
- **(lu)** `components/routeRetouch/RouteRetouchModal.tsx` **ne navigue pas** : il rend la proposition par
  `onOpen(handoff)` ; c'est `pages/route/RouteDetailPage.tsx` qui navigue. Le formulaire de sortie lui
  passe donc un `onOpen` qui ouvre `CreateRouteModal` : la page du parcours ne change pas. Il lui faut un
  `RouteDetailDto` **avec** sa trace (`route.tracks[0].line`) et l'offre
  (`useRouteRetouchOffer` / `GET …/routes/{slug}/retouch`).
- **(lu)** Accès au générateur : `useRouteCreateActions` (`components/team/dashboard/useTeamCreateActions.ts`)
  l'offre dès que `team.enableRoutes`, fermé (raison affichée) quand `teamPlannerQuotaReason` dit le quota
  épuisé ; **aucun drapeau client ne dit le moteur absent** (la génération répond
  `GENERATOR_UNAVAILABLE`). Le formulaire de sortie exige déjà `enableRides && enableRoutes` et un rôle
  d'organisation (`CreateRidePage`) : « Générer » y est donc toujours affiché, grisé au quota épuisé.
  Le tracé est ouvert à toutes les équipes (`RouteEditor`, API-228) : même règle.
- **(lu)** `lib/plannerQuota.ts` : `isPlannerQuotaSpent(team.plannerQuota, isPlatformAdmin)`,
  `resetMonthName`.
- **(lu)** `hooks/useRoutePlanner.ts` : le profil vit dans `localStorage` (`pedalons-router-profile`,
  `FASTBIKE` par défaut) ; `setRouterProfile` l'écrit. Pour qu'une pratique prérègle le tracé sans
  réécrire la mémoire de l'appareil, un **profil de session** s'ajoute (§10.2).
- **(lu)** `components/weather/DepartureWeather.tsx` (libellé « Au départ » fixe),
  `WeatherAttribution.tsx`, `WeatherStatusNotice.tsx` (`rides.weather.notYetAvailable`),
  `WeatherStaleBadge.tsx` ; `errors.api.DEPARTURE_WEATHER_RATE_LIMITED` existe (lot A) ;
  `lib/apiError.ts` : `ApiClientError.retryAfterSeconds`.
- **(lu)** `pages/ride/rideFormData.ts` : `rideToRequest` recopie chaque groupe champ par champ. **Il doit
  recopier `practice`** : un champ absent l'efface (§8.1), et ce projeté sert aussi au menu de publication
  de la page de la sortie (`rideStatusRequest`) — sans lui, publier une sortie effacerait ses pratiques.
- **(lu)** `pages/ride/CreateRidePage.tsx` : `templateForNewRide` et `initialValues` **étalent** les
  groupes du modèle (`...g`) : `practice` passe déjà dans le formulaire ; il ne reste qu'à le tester.
  `pages/ridetemplate/EditRideTemplatePage.tsx` étale aussi le modèle.
- **(lu)** `components/ride/RideGroupCard.tsx` (`badges` de `ChildCard`), `pages/ride/RideGroupPage.tsx`
  (`badges` de `ChildDetailShell`), `components/ride/RideSoloGroupPanel.tsx` (sortie à un seul groupe,
  affiché à la place des cartes) ; `components/card/common/Badge.tsx` (`SurfaceBadge`, modèle de la
  pastille) ; `lib/badgeColors.generated.ts` : `PRACTICE_COLORS`, `BADGE_VARIANTS.Practice = 'light'`.
- **(lu)** `components/common/EmptyState.tsx` (`variant="filtered"`, `actions`),
  `components/common/ResultCount.tsx` (`resource="routes"`, `order`), `CreateSplitButton.tsx` (modèle du
  bouton scindé : `Button.Group` + `Menu`, sections, `disabledReason` en deuxième ligne).
- **(lu)** `GET …/routes` : `minDistance`/`maxDistance` et `nearRadius` en mètres, `nearType`
  (`START`), `surfaceType` répétable, `windDirection` (`WindDirection`, huit valeurs en toutes lettres) ;
  la météo donne `CompassPoint` (`N`…`NW`) : une table de correspondance est nécessaire.
- **(supposé)** `getRoutesBulk(…, geometry: false)` rend encore `start`/`end` (seule la trace est retirée,
  d'après la description du paramètre) ; sinon l'écart d'un groupe ne s'affiche pas, sans erreur.
- **(supposé)** `useGetRoute` rend la trace complète (c'est ce que lit `RouteDetailPage` pour la retouche).

### 10.1 Découpage

Trois vagues : le formulaire consomme le sélecteur **et** le menu, qui consomment eux-mêmes les briques ;
les mettre dans la même vague ferait échouer le typecheck d'une unité sur un module qu'une autre n'a pas
encore écrit.

| Vague | Unité | Possède |
|---|---|---|
| 1 | U1 briques | `lib/rideRouteGap.ts`, `lib/practice.ts`, `lib/routePickerContext.ts`, `hooks/useDepartureWeather.ts`, `components/ride/RideFormWeather.tsx`, `components/ride/RouteGapNotice.tsx`, `components/weather/DepartureWeather.tsx`, `pages/ride/rideFormData.ts` (+ leurs tests) |
| 1 | U2 modales | `components/route/CreateRouteModal.tsx`, `components/route/RouteEditor.tsx`, `components/planner/RoutePlannerField.tsx`, `hooks/useRoutePlanner.ts`, `components/routeGenerator/RouteGeneratorModal.tsx`, `components/routeRetouch/RouteDeriveModal.tsx` (+ tests) |
| 1 | U3 pratique | `components/ride/PracticeBadge.tsx`, `components/ride/PracticeSelect.tsx`, `components/ride/RideGroupCard.tsx`, `pages/ride/RideGroupPage.tsx`, `components/ride/RideSoloGroupPanel.tsx`, `components/ridetemplate/RideTemplateEditor.tsx` (+ tests) |
| 2 | U4 sélecteur | `components/route/RoutePickerModal.tsx`, `components/route/RoutePickerCard.tsx`, `lib/routePickerFilters.ts` (+ tests) |
| 2 | U5 menu | `components/ride/routeMenu/RideRouteMenu.tsx`, `components/ride/routeMenu/useDeriveOffers.ts`, `components/ride/routeMenu/routeMenuQuota.ts` (+ tests) |
| 3 | U6 formulaire | `components/ride/RideEditor.tsx`, `pages/ride/CreateRidePage.test.tsx`, `components/ride/RideEditor.test.tsx` (nouveau) |
| 3 | U7 e2e | `frontend/e2e/ride-route-menu.e2e.ts` (+ au besoin un `frontend/e2e/support/rideRouteMenu.ts`) |

Personne n'édite `locales/*/common.json` (clés posées, §10.6), `src/api/`, un `*.generated.*`, ni ce plan.
`TripEditor.tsx` n'est pas touché.

### 10.2 Signatures figées de la vague 1

**`lib/practice.ts`** (U1)

```ts
import { RouteGeneratorType, RouterProfile, SurfaceType, type Practice } from '@/api/dto'
/** The surfaces the picker presets for a practice (plan §9): GRAVEL also sees MIXED. */
export function practiceSurfaces(practice: Practice): SurfaceType[] // ROAD→[ROAD], GRAVEL→[GRAVEL, MIXED], MTB→[MTB]
/** The surface a route created for the group starts with (same name). */
export function practiceSurfaceType(practice: Practice): SurfaceType
/** The generator's type of the same name. */
export function practiceGeneratorType(practice: Practice): RouteGeneratorType
/** The planner's profile: ROAD→FASTBIKE, GRAVEL→GRAVEL, MTB→MTB. */
export function practiceRouterProfile(practice: Practice): RouterProfile
```

**`lib/routePickerContext.ts`** (U1)

```ts
import type { CompassPoint, GeoPoint, Practice, WindDirection } from '@/api/dto'
/** What the ride form tells the route picker (plan §4.2). Absent: the picker of TripEditor, unchanged. */
export interface RoutePickerContext {
  /** The ride's start place: proximity preset, « Départ à … » and the gap. Absent: none of them. */
  start?: GeoPoint
  /** The ride's end place; absent with a start: a loop (the route's end is compared with the start). */
  end?: GeoPoint
  /** The departure's wind sector, preset as is (plan §9); absent without a forecast. */
  wind?: WindDirection
  /** The target group's practice; absent for the ride itself or a group without one. */
  practice?: Practice
  /** The picker's subtitle: « Pour la sortie » or « Pour le groupe {{name}} ». */
  subject: { kind: 'ride' } | { kind: 'group'; name: string }
  /** The caller organises or administers the team (or is a platform admin): LAST_USED is offered. */
  canSortByLastUsed: boolean
}
/** N→NORTH … NW→NORTH_WEST. */
export function compassToWindDirection(compass: CompassPoint): WindDirection
```

**`lib/rideRouteGap.ts`** (U1)

```ts
import type { GeoPoint } from '@/api/dto'
export const ROUTE_GAP_THRESHOLD_M = 500
/** A GeoJSON point ([lon, lat]) as a GeoPoint; undefined when absent or malformed. */
export function geoPointOf(point: { coordinates?: number[] } | null | undefined): GeoPoint | undefined
/** Great-circle distance in metres (the haversine of components/map/gradientColors). */
export function metersBetween(a: GeoPoint, b: GeoPoint): number
export interface RouteGap {
  /** Metres from the route's start to the ride's start place, only when above the threshold. */
  start?: number
  /** Metres from the route's end to the ride's end place — its start place when it has none. */
  end?: number
  /** True when the end was compared with the start place (no end place: a loop). */
  endIsLoop: boolean
}
/**
 * Plan §4.4: nothing without a ride start; strictly above `thresholdM`; a missing route point is not
 * checked. Undefined when nothing exceeds the threshold.
 */
export function routeGap(
  ride: { start?: GeoPoint; end?: GeoPoint },
  route: { start?: GeoPoint; end?: GeoPoint },
  thresholdM?: number
): RouteGap | undefined
```

**`components/ride/RouteGapNotice.tsx`** (U1)

```ts
export function RouteGapNotice(props: { gap: RouteGap | undefined; variant?: 'full' | 'short' }): JSX.Element | null
```

`full` : `Alert` jaune clair (`IconAlertTriangle`), `data-testid="route-gap-notice"`, une phrase :
départ et arrivée → `rides.routeGap.startAndLoop` (boucle) ou `startAndEnd` ; départ seul →
`rides.routeGap.start` ; arrivée seule → `rides.routeGap.loop` ou `rides.routeGap.end`. `short` : une
ligne `Text size="xs"` orange par écart (`rides.routeGap.short.start|loop|end`), même `data-testid`.
Distances par `useUnits().distance(m)`. `null` sans écart.

**`hooks/useDepartureWeather.ts`** (U1)

```ts
import type { GeoPoint, GetDepartureWeatherParams, PointWeatherDto, WindDirection } from '@/api/dto'
export const DEPARTURE_WEATHER_DEBOUNCE_MS = 800
/** Rereads of an UNAVAILABLE answer, then stop (plan §4.3). */
export const UNAVAILABLE_REREAD_DELAYS_MS = [3_000, 8_000, 20_000] as const
/** When a 429 carries no Retry-After. */
export const RATE_LIMIT_FALLBACK_SECONDS = 60
export type DepartureWeatherState =
  | { kind: 'idle' } // no point, no date or an invalid one: nothing asked, nothing shown
  | { kind: 'loading' }
  | { kind: 'pending' } // UNAVAILABLE, rereads left
  | { kind: 'unavailable'; retry: () => void } // UNAVAILABLE after the rereads
  | { kind: 'rateLimited' } // 429: waits Retry-After, then reads again by itself
  | { kind: 'error'; retry: () => void }
  | { kind: 'ready'; weather: PointWeatherDto } // OK, STALE, NOT_YET_AVAILABLE, OUT_OF_RANGE
/** lat/lon to 5 decimals, `at` as an ISO instant to the second: the query key. */
export function departureWeatherParams(point: GeoPoint, at: Date): GetDepartureWeatherParams
/** The wind sector of an OK or STALE forecast, for the picker; undefined otherwise. */
export function departureWind(state: DepartureWeatherState): WindDirection | undefined
export function useDepartureWeather(
  teamSlug: string,
  point: GeoPoint | undefined,
  at: Date | undefined
): DepartureWeatherState
```

Règles : point et date temporisés (`useDebouncedValue` de `@mantine/hooks`) ; `useGetDepartureWeather`
avec `enabled` seulement quand les deux existent, `retry: false`, `refetchOnWindowFocus: false`,
`meta: { [CLIENT_ONLY_QUERY]: true }`, `request: { skipErrorToast: true }` ; relecture d'un `UNAVAILABLE`
aux délais ci-dessus (compteur remis à zéro par une nouvelle clé ou par `retry`) ; `OUT_OF_RANGE` et
`NOT_YET_AVAILABLE` jamais relus ; 429 (`ApiClientError`, code `DEPARTURE_WEATHER_RATE_LIMITED`) →
`rateLimited`, une relecture après `retryAfterSeconds ?? 60` s, aucun bouton.

**`components/ride/RideFormWeather.tsx`** (U1)

```ts
export interface RideFormWeatherProps {
  state: DepartureWeatherState
  /** startPlace: « Au départ » + rides.departureWeather.hint; routeStart: « Au départ du parcours » + routeStart.hint. */
  source: 'startPlace' | 'routeStart'
  /** The ride route's name, for routeStart.hint. */
  routeName?: string
  /** The departure instant (ISO), shown as the forecast's time. */
  at: string
  /** The ride's zone (`rideZone`). */
  zone: string
}
export function RideFormWeather(props: RideFormWeatherProps): JSX.Element | null
```

`Paper withBorder`, `data-testid="ride-form-weather"`, `data-state={state.kind}` (et
`data-status={weather.departure.status}` en `ready`). `idle` → `null`. `loading` → `Skeleton`.
`pending` → `Loader` + `rides.departureWeather.pending`. `unavailable`/`error` →
`rides.departureWeather.unavailable` + bouton `rides.weather.retry`. `rateLimited` →
`errors.api.DEPARTURE_WEATHER_RATE_LIMITED`. `ready` : `OK`/`STALE` → `DepartureWeather` (libellé selon la
source), `WeatherStaleBadge` pour `STALE`, l'aide, `WeatherAttribution` ; `NOT_YET_AVAILABLE` →
`rides.weather.notYetAvailable` (date d'`availableFrom`, `useFormattedDate().formatDate`) + attribution ;
`OUT_OF_RANGE` → `rides.departureWeather.past`.

**`components/weather/DepartureWeather.tsx`** (U1) : prop facultative `label?: string`, défaut
`t('rides.weather.departure.label')` ; rien d'autre ne change.

**`pages/ride/rideFormData.ts`** (U1) : `rideToRequest` recopie `practice: group.practice` ; un
paragraphe de Javadoc dit que la météo au départ du formulaire est **côté client seulement**
(`CLIENT_ONLY_QUERY` dans `useDepartureWeather` : bornée en fréquence, dépend de l'instant, relue tant
qu'`UNAVAILABLE`) et n'est donc pas préchargée.

**`components/route/CreateRouteModal.tsx`** (U2) — props ajoutées, toutes facultatives :

```ts
initialGpxFile?: File
initialDraw?: boolean
initialGenerated?: GeneratedHandoff
/** The planner's profile for this creation (a group's practice); the device's remembered one otherwise. */
initialProfile?: RouterProfile
/** The form's surface when nothing was generated; ROAD otherwise. */
initialSurfaceType?: SurfaceType
```

`surfaceType` initial : `initialGenerated ? SurfaceType[initialGenerated.type] : initialSurfaceType ??
ROAD` (comme `CreateRoutePage`). Les quatre autres sont relayées à `RouteEditor`.

**`RouteEditor` → `RoutePlannerField` → `useRoutePlanner`** (U2) : `initialProfile?: RouterProfile`
relayé jusqu'à `UseRoutePlannerOptions.initialProfile`. Dans le hook : `const [sessionProfile,
setSessionProfile] = useState(initialProfile)` ; `routerProfile = sessionProfile ?? <profil mémorisé>` ;
`setRouterProfile(p)` vide le profil de session puis écrit la mémoire comme aujourd'hui. Ignoré quand
`initialState` est donné (un tracé enregistré garde le sien). La mémoire de l'appareil n'est écrite que
par un choix de la personne.

**`components/routeGenerator/RouteGeneratorModal.tsx`** (U2)

```ts
export interface RouteGeneratorInitialParams {
  start?: GeoPoint
  /** Absent: a loop. */
  end?: GeoPoint
  /** Absent: the team's dominant type, as today. */
  type?: RouteGeneratorType
}
// prop ajoutée :
initialParams?: RouteGeneratorInitialParams
```

Lu une fois, au montage (`useReducer(reduce, initialParams, init)`) : `start`/`end` par `pointToParam`.
L'hôte ne le monte qu'ouvert. `RouteEditor` ne lui passe rien : inchangé.

**`components/routeRetouch/RouteDeriveModal.tsx`** (U2)

```ts
export interface RouteDeriveModalProps {
  opened: boolean
  onClose: () => void
  team: TeamDetailDto
  /** The other group's route; its retouch offer (`available`, RESIZE) is already known. */
  routeSlug: string
  offer: RouteRetouchOfferDto
  /** The proposal chosen: the host opens CreateRouteModal with it — a new route, the original stays. */
  onOpen: (handoff: GeneratedHandoff) => void
}
export function RouteDeriveModal(props: RouteDeriveModalProps): JSX.Element | null
```

Charge `useGetRoute(team.slug, routeSlug, { query: { enabled: opened } })` ; pendant le chargement un
`Modal` avec `Loader` ; en erreur un `Modal` avec `error.loading` ; puis `RouteRetouchModal` (`opened`,
`initialMode="resize"`, `plannerQuota={team.plannerQuota}`, `onOpen`, **sans** `onEdit`).
`RouteDetailPage` n'est pas touchée.

**`components/ride/PracticeBadge.tsx`** (U3)

```ts
export function PracticeBadge(props: { practice?: Practice | null; size?: 'xs' | 'sm' | 'md' }): JSX.Element | null
```

`Badge color={PRACTICE_COLORS[p]} variant={BADGE_VARIANTS.Practice}`, `t(\`practice.${p}\`)`,
`data-testid="practice-badge"`, `data-practice={p}`. `null` sans pratique.

**`components/ride/PracticeSelect.tsx`** (U3)

```ts
export function PracticeSelect(props: {
  value: Practice | undefined
  onChange: (practice: Practice | undefined) => void
  /** Shows rides.create.form.groups.practice.hint: the ride form only. */
  withHint?: boolean
  'data-testid'?: string
}): JSX.Element
```

Mantine `Select` `clearable`, `allowDeselect`, libellé `rides.create.form.groups.practice.label`,
placeholder `…practice.placeholder`, données `Object.values(Practice)` libellées `practice.*`.

### 10.3 Signatures figées de la vague 2

**`lib/routePickerFilters.ts`** (U4)

```ts
export const PICKER_DEFAULT_RADIUS_M = 15_000
export const PICKER_RADIUS_CHOICES_M = [5_000, 15_000, 30_000, 50_000] as const
export const PICKER_PAGE_SIZE = 20
export type PickerPreset = 'near' | 'surface' | 'wind'
export interface PickerFilters {
  search: string
  minDistance?: number // metres
  maxDistance?: number
  surfaces: SurfaceType[] // empty: every surface
  wind?: WindDirection
  radiusM?: number // undefined: no proximity (always undefined without context.start)
  sortBy?: RouteSortBy // undefined: the server's default
  sortDir: SortDirection
}
/** Presets of plan §4.2: radius 15 km when start, practice's surfaces, the wind; LAST_USED DESC when allowed. */
export function pickerPresets(context: RoutePickerContext | undefined): PickerFilters
/** The presets still in force, in the chips' order near, surface, wind. */
export function activePresets(filters: PickerFilters, context: RoutePickerContext | undefined): PickerPreset[]
export function liftPreset(filters: PickerFilters, preset: PickerPreset): PickerFilters
/** « Tout retirer » / « Retirer les filtres »: every filter, search and distances included; the sort stays. */
export function liftAll(filters: PickerFilters): PickerFilters
export function hasFilters(filters: PickerFilters): boolean
/** Without context: exactly today's { page, size, search, excludeDeleted: true } (TripEditor's key). */
export function pickerListParams(
  filters: PickerFilters,
  context: RoutePickerContext | undefined,
  page: number
): ListRoutesParams
```

Avec contexte : `view: COMPACT`, `excludeDeleted: true`, `surfaceType` (liste), `windDirection`,
`nearLat`/`nearLon`/`nearRadius`/`nearType: START` quand `radiusM` et `context.start`, `sortBy`/`sortDir`.
`LAST_USED` n'est **jamais** envoyé quand `canSortByLastUsed` est faux.

**`components/route/RoutePickerModal.tsx`** (U4) — props ajoutées :

```ts
/** The ride form's context (plan §4.2). Absent: the picker as it was — TripEditor keeps it. */
context?: RoutePickerContext
/** The filtered empty state's « Générer un parcours … »; absent: no such button. */
onGenerate?: () => void
```

Les filtres se remettent aux préréglages à chaque ouverture ; toujours aucune requête fermé.
`data-testid` : `route-picker` (contenu), `route-picker-chip-near|surface|wind`, `route-picker-clear-all`,
`route-picker-card` (avec `data-route-slug`), `route-picker-empty`.

**`components/route/RoutePickerCard.tsx`** (U4)

```ts
export function RoutePickerCard(props: {
  route: RouteDto
  context: RoutePickerContext
  selected: boolean
  onChoose: (route: RouteDto) => void
}): JSX.Element
```

Vignette, nom, distance, dénivelé, `SurfaceBadge`, « Départ à … » (`routes.picker.fromStart`, avec
`context.start` et `route.start`), dernière utilisation (`routes.picker.lastUsed.future|past|never` :
futur strictement après maintenant ; `never` seulement quand `context.canSortByLastUsed`, le champ
n'étant envoyé qu'à l'organisation), `RouteGapNotice variant="short"` (`routeGap` sur `route.start`/`end`),
bouton `routes.picker.choose`.

**`components/ride/routeMenu/RideRouteMenu.tsx`** (U5)

```ts
export interface RouteMenuSource {
  /** 'ride' or the group's index as a string: React key and data-testid suffix. */
  key: string
  /** « La sortie » or the group's name. */
  label: string
  routeSlug: string
  /** Metres, for the item's second line. */
  distanceM?: number
}
export interface RideRouteMenuProps {
  /** Prefix of the data-testids: the main button is `${testId}`, the chevron `${testId}-more`, items `${testId}-item-<x>`. */
  testId: string
  teamSlug: string
  /** « Changer de parcours » instead of « Sélectionner un parcours ». */
  hasRoute: boolean
  onSelect: () => void
  /** Absent: « Générer » not shown. */
  onGenerate?: () => void
  /** Second line of « Générer » (rides.routeMenu.generateHint / generateHintPractice), computed by the host. */
  generateHint?: string
  onImport: () => void
  onDraw: () => void
  /** Set when the team's quota is spent: generate, draw and derive are disabled, generate shows it. */
  quotaReason?: string
  /** « Même parcours que »; absent or empty: no section (always so on the ride). */
  sameAs?: RouteMenuSource[]
  onSameAs?: (source: RouteMenuSource) => void
  /** « Dérivé de » candidates: their offers are asked when the menu opens, never before. */
  deriveFrom?: RouteMenuSource[]
  onDerive?: (source: RouteMenuSource, offer: RouteRetouchOfferDto) => void
}
export function RideRouteMenu(props: RideRouteMenuProps): JSX.Element
```

Items : `select`, `generate`, `import`, `draw`, `same-<key>`, `derive-<key>`, `derive-loading`.
Section « Nouveau parcours » (générer, importer, tracer), « Même parcours que », « Dérivé de »
(seulement les sources dont l'offre est `available` avec `RESIZE` ; ligne grisée
`rides.routeMenu.derivedLoading` pendant le chargement ; section absente si aucune ne convient).

**`components/ride/routeMenu/useDeriveOffers.ts`** (U5)

```ts
export function useDeriveOffers(
  teamSlug: string,
  routeSlugs: string[],
  enabled: boolean
): { offers: Map<string, RouteRetouchOfferDto>; isPending: boolean }
```

`useQueries` sur `getGetRouteRetouchOfferQueryOptions` (même clé que `useRouteRetouchOffer`, donc même
cache), mêmes options que lui (`staleTime` 5 min, `retry: false`, client seulement, sans notification),
slugs dédoublonnés. Une requête par parcours **candidat**, seulement menu ouvert : ce n'est pas une liste
paginée, le nombre est celui des groupes.

**`components/ride/routeMenu/routeMenuQuota.ts`** (U5)

```ts
/** « Les 20 tracés du mois de l'équipe sont utilisés. Retour le 1er décembre. », or undefined when not spent. */
export function routeMenuQuotaReason(
  t: TFunction,
  language: string,
  quota: PlannerQuotaDto | null | undefined,
  isPlatformAdmin: boolean
): string | undefined
```

### 10.4 Le formulaire (U6, vague 3)

- Points : `startPoint = geoPointOf(startPlace.data?.geometry)`, `endPoint` par un `useGetPlace` du lieu
  d'arrivée (même cache que `PlaceAutocomplete`, préchargé en édition par `rideFormPlaceIds`).
- Météo : `point = startPoint ?? geoPointOf(rideRoute.data?.start)`, source `startPlace`/`routeStart`,
  `at = wallTimeToInstant(form.values.dateTime, rideZone)` (mémoïsé sur la chaîne et le fuseau, invalide →
  `undefined`), `useDepartureWeather(teamSlug, point, at)`, `<RideFormWeather>` sous les deux lieux.
- Contexte du sélecteur par cible : `{ start: startPoint, end: endPoint, wind: departureWind(weather),
  practice: <pratique du groupe>, subject, canSortByLastUsed: teamAccess(team, isPlatformAdmin).isOrganizer }`.
- `RideRouteMenu` remplace les boutons « Sélectionner / Changer » de la sortie et de chaque groupe ;
  « Retirer » reste à côté (sur un groupe, `rides.routeMenu.useRideRoute` quand la sortie a un parcours).
  `sameAs` d'un groupe : la sortie (si elle a un parcours) puis les autres groupes à parcours propre,
  sans celui que le groupe a déjà. `deriveFrom` : les autres groupes à parcours propre.
- Générer : `RouteGeneratorModal` monté seulement ouvert, `initialParams = { start: point, end: endPoint,
  type: practice && practiceGeneratorType(practice) }` ; `onUse` ferme et ouvre `CreateRouteModal` avec
  `initialGenerated = { polyline, type, distanceM }`. Importer : `CreateRouteModal` seul. Tracer :
  `initialDraw` + `initialProfile = practiceRouterProfile(p)`. Dériver : `RouteDeriveModal` → `onOpen` →
  `CreateRouteModal` avec `initialGenerated`. `initialSurfaceType = practiceSurfaceType(p)` partout où une
  pratique existe. La cible (`Target`) est gardée jusqu'à `onRouteCreated`.
- Écart : `RouteGapNotice` sous l'aperçu de la sortie (`rideRoute.data`) et sous celui d'un groupe **à
  parcours propre** (`groupRoutesBySlug`) ; un groupe sans parcours dit
  `rides.routeMenu.groupFallback` et ne répète pas l'écart de la sortie.
- `PracticeSelect withHint` par groupe, `PracticeBadge` dans l'en-tête du groupe.

### 10.5 Tests attendus

- U1 : `lib/rideRouteGap.test.ts` (sans départ → rien ; 499/500/501 m ; sans arrivée → boucle comparée au
  départ ; avec arrivée ; point de parcours manquant ; `geoPointOf` malformé) ; `lib/practice.test.ts`
  (les trois tables, `compassToWindDirection` des huit secteurs) ; `hooks/useDepartureWeather.test.tsx`
  (aucune requête sans point ou date ; temporisation ; UNAVAILABLE relu puis `unavailable`, `retry`
  relance ; OK/NOT_YET_AVAILABLE/OUT_OF_RANGE jamais relus ; 429 attend `Retry-After` ; `departureWind`) ;
  `components/ride/RideFormWeather.test.tsx` (chaque état, attribution, libellé de la source) ;
  `pages/ride/rideFormData.test.ts` (`practice` recopiée).
- U2 : `CreateRouteModal.test.tsx` (relais, surface initiale) ; `RouteGeneratorModal.test.tsx`
  (paramètres initiaux dans la requête) ; `useRoutePlanner` profil de session (mémoire non écrite) ;
  `RouteDeriveModal.test.tsx` (pas de requête fermé, chargement, `onOpen` relayé, pas de « Remplacer »).
- U3 : `PracticeBadge.test.tsx`, `PracticeSelect.test.tsx`, `RideGroupCard.test.tsx` et
  `RideGroupPage.test.tsx` complétés.
- U4 : `lib/routePickerFilters.test.ts`, `RoutePickerModal.test.tsx` (sans contexte : paramètres d'hier ;
  préréglages ; puce retirée → requête sans le filtre ; LAST_USED par défaut seulement si permis ; vide
  filtré et ses deux actions ; aucune requête fermé).
- U5 : `RideRouteMenu.test.tsx` (entrées selon les props, quota grisé avec raison, import jamais grisé,
  « Dérivé de » demandé à l'ouverture seulement, filtrage RESIZE) ; `routeMenuQuota.test.ts`.
- U6 : `RideEditor.test.tsx` (pratique envoyée, menu d'un groupe, « Même parcours que », écart affiché),
  `CreateRidePage.test.tsx` (pratique reprise du modèle).
- U7 : `e2e/ride-route-menu.e2e.ts`, non lancé ici.

### 10.6 Clés i18n posées (fr et en)

`practice.ROAD|GRAVEL|MTB` ; `rides.create.form.groups.practice.label|placeholder|hint` ;
`rides.routeMenu.more|newSection|generate|generateHint|generateHintPractice|import|draw|quotaSpent|
quotaSameLimit|sameAs|sameAsRide|derivedFrom|derivedItem|derivedHint|derivedLoading|rideSection.label|
rideSection.hint|useRideRoute|groupFallback|groupsHint` ; `rides.routeGap.start|loop|end|startAndLoop|
startAndEnd|short.start|short.loop|short.end` ; `rides.departureWeather.hint|routeStart.label|
routeStart.hint|pending|unavailable|past` ; `routes.picker.forRide|forGroup|radius|radiusAny|presetHint|
clearAll|chip.near|chip.remove|chip.practice.<Practice>|chip.wind.<WindDirection>|sortHint.LAST_USED|
fromStart|lastUsed.never|lastUsed.future|lastUsed.past|choose|filteredEmpty.title|
filteredEmpty.description|filteredEmpty.descriptionOwn|filteredEmpty.clear|generate.<Practice>`.
Réutilisées : `rides.create.form.route.select`, `routes.form.changeRoute`, `rides.create.form.route.clear`,
`routes.list.filters.sort.*` (dont `LAST_USED`), `routes.list.filters.distance.*`,
`routes.list.filters.surfaceType.label`, `routes.list.filters.windDirection.*`, `routes.surfaceType.*`,
`routes.picker.search|title|clearSelection`, `rides.weather.*`, `errors.api.DEPARTURE_WEATHER_RATE_LIMITED`.

### 10.7 Ce qui reste incertain

- Le moteur absent : aucun signal client, « Générer » reste affiché et le générateur dit l'erreur.
- « Importer un GPX » ouvre la modale sur son champ de fichier plutôt qu'un sélecteur de fichier direct :
  un `FileButton` dans un `Menu.Item` est démonté à la fermeture du menu avant le `change`.
- `start`/`end` de `getRoutesBulk` sans géométrie (§10.0, supposé).
- `lastUsedAt` daté par `useFormattedDate` (fuseau du lecteur), pas en rendez-vous : c'est la date d'une
  autre sortie, pas celle-ci.
