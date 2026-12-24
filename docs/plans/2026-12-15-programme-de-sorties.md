# Programme de sorties sur plusieurs dates (`WEB-254`)

> **État au 2026-12-19** : les trois lots sont codés et leur e2e est vert (2026-12-18). Restent, sous
> `WEB-254` : la comparaison à la maquette, la recette du lot 2 au bureau et au téléphone, celle du lot 3 sur
> une pile où le catalogue est allumé, la page du centre d'aide, et deux arbitrages de l'utilisateur encore
> ouverts — la règle « jamais roulés en fin de liste » du lot 2 (§7, E4) et tous les choix du lot 3 (§8,
> F1 à F15), faits sans lui. Le catalogue est allumé en production depuis le
> 2026-12-22 (`API-207`) : la section « À étudier » y apparaît après une première passe de nuit réussie.

Écrit le 15 décembre 2026. Le plan à part qu'annonçaient l'entrée `WEB-254` et le plan
[« Feuille de sortie »](archive/2026-12-01-feuille-de-sortie.md) (§5, §7 et §10). L'esquisse est l'écran 5 de
sa maquette : [Programme du club](https://claude.ai/artifact/R6ieEw8mwfjMsz5XDC4kwA#artboard-Programme-club)
(non consulté pendant l'écriture du lot 1, faute de navigateur : la mise en page est à comparer pendant
la recette).

## 1. Le problème

Un club qui prépare ses sorties plusieurs semaines à l'avance les crée une par une, depuis le même
modèle, sans vue d'ensemble : la liste des sorties mêle tout, et rien ne montre quelles dates ont déjà
leur parcours. Le plan du 1er décembre le dit en une phrase : « ce modèle, ces huit dimanches ».

## 2. Les trois lots

| Lot | Contenu | État |
|---|---|---|
| 1 | Créer une série de brouillons depuis un modèle, en un geste ; tableau « dates × groupes » des sorties à venir du modèle, en lecture, chaque ligne ouvrant la feuille de la sortie | codé le 2026-12-15 (contrat 21.5.0) |
| 2 | Choisir un parcours dans une case du tableau ; les parcours les moins roulés à côté | codé le 2026-12-17 (site seul, §7), e2e vert le 2026-12-18, recette à faire |
| 3 | La liste « à étudier » des propositions du générateur, relues par un Organisateur avant d'entrer au programme | codé le 2026-12-18 (site seul, §8), e2e vert le 2026-12-18, recette à faire |

Hors des trois lots : publier une série d'un geste (voir `WEB-410`), supprimer ou décaler une série, un lien vivant
modèle → sorties (plan du 1er décembre §4.1), l'application mobile (l'endpoint lui reste ouvert), la page
du centre d'aide.

## 3. Lot 1 — ce qui a été construit

**API.** `POST /api/teams/{teamSlug}/ride-templates/{templateSlug}/rides` (`createRidesFromTemplate`),
corps `{ dateTimes: EventDateTime[] }`, 1 à 26 dates distinctes, réponse 201
`{ rides: RideDto[] }` dans l'ordre chronologique. Chaque sortie reprend du modèle ce que la feuille en
reprend (`templateRideValues` côté site) : nom numéroté, texte, visibilité, lieux, étiquettes, groupes
(nom, heure, allure, places, pratique) et `templateId` ; elle est en `DRAFT`, sans `publishAt`, sans
parcours ni capitaine. Le filtre `template=<id>` s'ajoute à `GET …/publications` et à
`GET …/publications/count` (le comptage promet les mêmes filtres que la liste).

**Site.** La page « Programme de sorties » (`rideProgram` : `/equipes/{teamSlug}/admin/programme-sorties`,
`/teams/{teamSlug}/admin/ride-program`, web seulement, `?template=<slug>`, `?p=`), onglet « Programme »
de l'administration. Trois entrées : l'onglet, « Programmer des dates » sur la carte d'un modèle,
« Plusieurs dates ? Préparer un programme » sous les modèles de l'écran « Sur quelle base ».

## 4. Arbitrages du lot 1

| # | Décision | Raison |
|---|---|---|
| D1 | Lot 1 = création d'une série + tableau en lecture | sans tableau, le résultat ne se voit qu'en fouillant la liste des sorties |
| D2 | Backend + site ; pas de mobile | la feuille de sortie est d'abord web (plan du 1er décembre §9, §12) |
| D3 | Le programme part d'un modèle, et seulement d'un modèle | plan §4.1, entrée `WEB-254` |
| D4 | **Création côté serveur, un appel, une transaction** | tout ou rien (N appels du site peuvent laisser cinq brouillons sur huit) ; numérotation sûre |
| D5 | **Les sorties créées sont des brouillons, sans `publishAt`** | plan §7 « plusieurs brouillons » ; un brouillon ne notifie personne. Le `status` du modèle est ignoré ici. **Revu le 2026-12-24 (`WEB-410`)** : le programme peut donner à chaque brouillon un `publishAt`, N jours avant la sortie à une heure donnée ; sans ce réglage, rien ne change, et personne n'est prévenu à la création |
| D6 | Les dates : une règle (première date et heure, chaque semaine ou toutes les deux semaines, nombre) propose une liste à cocher ; on peut ajouter une date isolée ; le serveur ne reçoit que la liste | public âgé : une liste de dates, pas une règle de répétition ; pas de glisser-déposer (plan §5) |
| D7 | Une heure pour toute la série ; les groupes gardent les heures du modèle | `RideRequest.dateTime` ; une heure par date se règle dans la feuille |
| D8 | **Numérotation poursuivie dans l'ordre chronologique, compteur avancé de N sous verrou de la ligne du modèle** (`SELECT … FOR UPDATE`) | deux programmes faits en même temps prennent des numéros consécutifs ; le chemin à une sortie (`raiseNextNumber`) est inchangé |
| D9 | 1 à 26 dates par appel, distinctes (`RIDE_SERIES_DUPLICATE_DATE`, 400) ; les dates passées ne sont pas refusées | six mois hebdomadaires ; `createRide` ne refuse pas non plus le passé (imports d'historique) |
| D10 | Endpoint sous le modèle, pas sous `/rides/` | un littéral à côté de `/rides/{rideSlug}` est un piège |
| D11 | Le cœur de `RideService.createRide` est extrait (`create`) et partagé par la création simple et la série | mêmes invariants : fuseau, slug unique, groupes, fin, étiquettes, vignettes, événement de changement |
| D12 | Le tableau lit la liste existante des publications avec le filtre `template` | plus petit qu'un nouvel endpoint ; visibilité héritée (un membre simple ne voit pas les brouillons) |
| D13 | Colonnes = groupes actuels du modèle, appariés par nom ; « Autres groupes » pour le reste ; groupes voisins sur le même parcours dans une même case ; deux « Parcours à venir » jamais fusionnés | pas de lien vivant (§4.1) ; « une case commune » (plan §5) |
| D14 | Une date d'un jour qui a déjà une sortie du modèle est signalée (« Déjà au programme ») et décochée, pas refusée par le serveur | deux sorties le même jour sont permises ; le doublon involontaire est l'erreur la plus probable d'un programme refait |
| D15 | La page vit sous `/admin/` | `/sorties/programme` masquerait une sortie dont le slug serait `programme` |
| D16 | Organisateurs et Administrateurs | `RideTemplateAccessChecker`, `@CheckAccess(RIDE, CREATE)` |
| D17 | Contrat 21.1.0 → 21.5.0, additif | règle du dépôt |
| D18 | Un `template` qui n'est pas un TSID ne rend rien | on a demandé les sorties d'un modèle : ni 400, ni tout |

## 5. Limites connues du lot 1

- « Déjà au programme » et la première date proposée se jugent sur la page du tableau affichée
  (26 sorties) ; au-delà, un doublon de jour n'est pas signalé.
- Les sorties créées avant `API-244` n'ont pas de modèle mémorisé : elles n'apparaissent pas au tableau
  (dit sous le tableau vide).
- Un nom de modèle de 200 caractères donne, numéroté, un nom de sortie au-delà de la borne de
  `RideRequest.name` ; la colonne l'accepte (la validation du formulaire n'est pas rejouée).

## 6. Vérification

- Backend : `RideSeriesResourceTest` (création, numérotation, refus, droits, multi-domaine, filtre) —
  à lancer : `cd backend && mvn test -Dtest='RideSeriesResourceTest,RideResourceTest,RideTemplateResourceTest'`.
- Site : `rideProgram.test.ts`, `RideProgramPage.test.tsx`, `RideTemplateCard.test.tsx`,
  `TeamAdminLayout.test.tsx`.
- E2E : `frontend/e2e/ride-program.e2e.ts`, et l'écran `rideProgram` dans `routes-render`.

## 7. Lot 2 — choisir un parcours dans le tableau

Codé le 17 décembre 2026, sans changement d'API : `PUT …/rides/{slug}` avec `expectedVersion` et le tri
`LAST_USED` avec `lastUsedExceptRide` (`API-232`, `WEB-260`) suffisaient.

| # | Décision | Raison |
|---|---|---|
| E1 | Brouillons seulement, si la sortie est modifiable et si l'équipe a sorties et parcours | un parcours qui arrive sur une sortie publiée prévient les personnes inscrites ; un programme ne notifie personne (D5) |
| E2 | Cases vides seulement, « Autres groupes » compris | changer un parcours peut poser « Garder ce parcours ? », qui vit dans la feuille |
| E3 | Un panneau latéral ouvert par la case, `ProgrammeRoutePanel`, bâti sur les pièces de la feuille (`sheetRoutesParams`, `SheetRouteRow`, `RouteFilters`) | un seul geste pour choisir un parcours (plan du 1er décembre §4.4) ; `RouteChoicePanel` exige le formulaire, le générateur et le quota |
| E4 | « Les moins roulés récemment » : dernier usage le plus ancien d'abord, sorties prévues comprises ; jamais roulés en fin de liste, dit à l'écran | plan du 1er décembre §5 ; règle d'`API-232` |
| E5 | Parcours proches du départ, dit à l'écran ; toute la bibliothèque sans lieu de départ | même règle que la feuille (`WEB-278`) |
| E6 | Pas de vent | la prévision s'arrête à sept jours |
| E7 | La sortie est relue à chaque ouverture, puis réécrite avec un seul `routeSlug` changé, sa version et sans étiquettes | un champ absent du `PUT` est effacé, sauf les étiquettes ; un conflit n'écrase rien, se dit et relit la sortie |
| E8 | Le groupe est visé par son id ; deux groupes du même nom ont chacun leur case | un nom n'identifie pas un groupe |
| E9 | Créer, tracer ou importer un parcours reste dans la feuille | quota, générateur et nommage y sont |

Vérification : `programmeRouteChoice.test.ts`, `ProgrammeRoutePanel.test.tsx`, `rideProgram.test.ts`,
`RideProgramPage.test.tsx` ; e2e « an organizer chooses a route from the table » dans
`ride-program.e2e.ts`, vert le 2026-12-18.

## 8. Lot 3 — les propositions du générateur « à étudier »

Codé dans la nuit du 17 au 18 décembre 2026, sans arbitrage de l'utilisateur : chaque choix ci-dessous
est à relire. Site seul, contrat inchangé (21.5.0).

Dans le panneau d'une case (§7), quand le générateur a préparé pendant la nuit des boucles depuis le
départ de la sortie, un choix « Parcours de l'équipe | À étudier » apparaît. « À étudier » montre la
carte des boucles et leur rose, une par direction, avec leurs chiffres et le coût en quota ;
« Mettre au programme » crée le parcours puis le donne au groupe.

| # | Arbitrage | Raison |
|---|---|---|
| F1 | Pas de nouvelle saisie multi-dates | déjà livrée au lot 1 |
| F2 | Site seul ; ni backend, ni contrat, ni mobile | tout ce qu'il faut existe |
| F3 | Les propositions sont les boucles du catalogue de la nuit (`GET …/route-generator/catalog`, `API-207` lot 7) | préparées d'avance, sans moteur ni quota à la lecture |
| F4 | Aucun état « à étudier » enregistré ; une proposition n'est un parcours qu'une fois mise au programme | arbitrage du 1er décembre : pas d'état brouillon de parcours |
| F5 | La liste vit dans le panneau de la case, à côté des parcours de l'équipe, avec les mêmes filtres | la case donne la cible |
| F6 | Relue = vue sur la carte avec ses chiffres, direction par direction ; entrée par « Mettre au programme » seulement, le coût écrit avant | relecture par un Organisateur |
| F7 | Pas de section sans départ, ni avec un départ à plus de 200 m du départ des boucles | `useRouteGeneratorCatalog` ; l'indisponible ne s'affiche pas |
| F8 | Type = filtre de pratique (préréglé par le groupe) ; aucun → route ; plusieurs → route puis gravel ; VTT seul → pas de section | le catalogue n'a rien en VTT |
| F9 | Distance = filtre du panneau, bornée à 10–200 km ; « Toutes » → 50 km (défaut du serveur), la bande servie est écrite | un seul réglage |
| F10 | Catalogue éteint, vide, en erreur, ou quota épuisé → pas de section à l'ouverture ; une fois sur « À étudier », des filtres sans boucle le disent sur place | « A failure says nothing », mais le panneau ne saute pas sous la main |
| F11 | `POST …/routes` (points de la boucle, compté dans le quota) puis `PUT …/rides/{slug}` avec `createdRouteSlugs: [slug]` | le parcours est fait pour la sortie (`API-246`) |
| F12 | Nom « {sortie} – {groupe} », visibilité de la sortie jamais publique, revêtement de la pratique du groupe sinon du type, `excludedFromGenerator: false` — par `sheetRouteName` et `sheetRouteVisibility`, les règles de la feuille | une seule règle |
| F13 | Échec de l'écriture après création : le parcours reste dans la banque, un message le dit, la sortie est relue ; jamais supprimé. Un nouvel essai depuis le panneau ouvert redonne ce même parcours, sans en créer un second | quota déjà tiré |
| F14 | Pas de bouton « Écarter » | rien à enregistrer |
| F15 | Brouillons et cases vides seulement | hérité du lot 2 |

Code : `proposalType`, `proposalDistanceKm`, `proposalRouteRequest` et le drapeau `created` de
`programmeRouteRequest` dans `pages/ridetemplate/programmeRouteChoice.ts` ;
`components/ridetemplate/ProgrammeStudyList.tsx` (carte chargée à la demande, `CatalogRose` avec
un titre et un texte à lui) ; le geste en deux appels dans `ProgrammeRoutePanel.tsx`.

Vérification : `programmeRouteChoice.test.ts`, `ProgrammeRoutePanel.test.tsx` ; e2e « an organizer
puts a proposal of the night into the programme » dans `ride-program.e2e.ts` (catalogue simulé par
`page.route`), vert le 2026-12-18 sur la pile e2e d'optiplex, bureau et téléphone. La section n'apparaît que là où
`ROUTE_GENERATOR_CATALOG_ENABLED` est vrai : en production depuis le 2026-12-22, pas sur staging.
