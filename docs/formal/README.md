# Modèles formels du backend

Modèles TLA+ (vérifiés par TLC) et Lean 4 écrits le 11 octobre 2026 pour chercher des défauts de
concurrence et de logique dans le backend. Ils modélisent le code **tel qu'il était ce jour-là**
(`d9d14c62`), avec les hypothèses de déploiement : une réplique, mais deux backends pendant la
minute d'un déploiement start-first, schedulers actifs des deux côtés, PostgreSQL en READ
COMMITTED. Les dix-sept défauts trouvés ont chacun un test de reproduction, et sont corrigés sous
leur identifiant de ledger (colonne « Ledger »).

Ce sont des modèles d'enquête, pas une spécification tenue à jour : le code a changé depuis
(c'est le but), et rien ne les rejoue en CI. Un modèle sert à nouveau quand on retouche le
mécanisme qu'il décrit — le rejouer, l'adapter au nouveau code, et regarder la variante `Fix`.

## Lancer

```bash
# TLA+ : tla2tools.jar (https://github.com/tlaplus/tlaplus/releases), depuis le dossier du modèle
java -XX:+UseParallelGC -cp tla2tools.jar tlc2.TLC -workers auto <Module>.tla -config <Fichier>.cfg

# Lean 4 (4.34, sans Mathlib) : les preuves passent si le fichier compile ; les #eval impriment
lean <Fichier>.lean
```

`CoalesceRace` demande en plus l'option `-deadlock` : ses modifications sont en nombre borné, et sans
elle TLC prend la fin normale du modèle pour un blocage et s'arrête avant d'atteindre la violation.

Un `.cfg` décrit une configuration : constantes, invariant vérifié, et le plus souvent un drapeau
qui choisit entre le code tel quel et une variante corrigée (`…Fix`, `…_TRUE`, `Fixed`, `Sorted`).
Une variante d'un même module sous un autre nom de fichier (`jobs/AC_A.tla`, `UE_B.tla`…) est une
copie aux constantes figées, TLC exigeant que le module porte le nom du fichier.

## Ce que chaque modèle établit

| Dossier | Modèle | Propriété | Résultat sur le code d'origine | Ledger |
|---|---|---|---|---|
| `auth` | `OtpVerify.tla` | essais comparés ≤ limite ; un code épuisé ou utilisé le reste | violé (mise à jour perdue) ; `OV_*Fix` tient | `SEC-34` |
| `auth` | `OtpIssue.tla` | ≤ 3 codes par fenêtre ; un seul code vivant | violé ; `OI_Fix` tient | `SEC-35` |
| `auth` | `Throttle.tla` | essais de mot de passe jusqu'au bcrypt ≤ limite | violé ; `TH_Fix` tient | `SEC-36` |
| `auth` | `PasskeyChallenge.tla` | un challenge, une session | violé ; `PC_Fix` tient | `SEC-37` |
| `auth` | `RefreshRotation.tla` | pas de déconnexion sans voleur ; voleur contenu (limite de `SEC-27`) ; une rotation par jeton | réponse perdue ⇒ déconnexion ; les deux autres tiennent | `API-94` |
| `auth` | `DeviceFlow.tla` | une session par code d'appairage, pour le premier approbateur | tient | — |
| `ride-participation` | `RideJoin.tla` | un groupe par sortie et par membre ; capacité ; pas de participation orpheline | les deux premiers violés, `_TRUE` (sortie verrouillée) tient ; le troisième tient | `API-98`, `API-99` |
| `ride-participation` | `LeaveAccess.lean` | le contrôle LEAVE porte sur la sortie dont on supprime la participation | contre-exemple prouvé | `SEC-38` |
| `jobs` | `UserExport.tla` | un export prêt n'est jamais jeté ; tout lien envoyé fonctionne | violés ; `UE_AF` tient | `API-95`, `API-96` |
| `jobs` | `AssetCleanup.tla` | un asset rattaché a son fichier ; un orphelin survivant aussi | violés ; `AC_AF` (suppression après commit) tient | `API-97` |
| `jobs` | `FeedbackWorker.tla` | une issue par signature ; aucune occurrence perdue | violés ; `FW_F` tient | `ISSUE-8`, `ISSUE-9` |
| `jobs` | `AutoPublish.tla` | une notification par publication, publiée seulement à échéance ou à la main | tient | — |
| `notif` | `CoalesceRace.tla` | les inscrits apprennent l'état courant de la sortie | violé, même avec un seul dispatcher ; `_5` (code actuel) tient ; voir la note | `NOTIF-10`, `NOTIF-11` |
| `notif` | `DeliveryQueue.tla` | au plus une livraison sans crash ; rien de perdu ni de bloqué | tient (au-moins-une-fois documenté en cas de crash) | — |
| `notif` | `RetentionBound.lean` | la rétention ne touche jamais un travail vivant ; backoff borné | prouvé | — |
| `weather` | `WeatherCells.tla` (+ `planner.sql`, `store.sql`) | pas de deadlock planificateur/stockage ; pas de fetch concurrent ; le ménage ne supprime rien d'utile | deadlock (reproduit sur PostgreSQL 17 avec les deux scripts) ; le reste tient | `API-100` |
| `biketeam` | `BiketeamJob.tla` | un écrivain par job ; pas de doublon ; pas de purge active ; tout job se termine ; un reset survit à un crash | le dernier violé (`Main`, `MainFail`), `Fixed` tient ; `Stall` montre la limite connue d'un worker plus lent que `stuck-after` | `MIG-15` |
| `messaging` | `MessageSync.tla` | un client n'est jamais au-delà d'un changement qu'il n'a pas ; un message par `clientId` ; numéros sans trou | tient (`MS`) ; violé si les numéros viennent d'une séquence ou d'un TSID (`MS_NoLock`, `MS_NoLockGap`) ou si les lignes sont lues avant la tête (`MS_RowsFirst`) | `MSG-1` |
| `pure` | `AdGrid.lean` | le flou d'une annonce et la sonde de proximité ne fuient rien de plus que la cellule ; Java et SQL tombent dans la même cellule | prouvé, et 0 écart sur 773 575 points | — |
| `pure` | `GroupTime.lean` | un groupe garde son départ quand on réenregistre une sortie passée après un changement de fuseau | violé (±24 h), variante corrigée tient | `API-101` |

Depuis `API-344`, le stockage écrit aussi `weather_hourly_meteofrance`, sous le même bail de cellule
que les heures ECMWF, et le planificateur écrit `weather_needs` une ligne par transaction, hors de
celles des cellules : le modèle `weather` reste valable et ne les représente pas.

`MessageSync` a été écrit avec le code qu'il décrit, le 26 décembre 2026, et non pour chercher un défaut : ses
trois variantes violées disent ce qu'il ne faut pas changer dans `ConversationRepository` et `MessageService`.

**Note sur `BiketeamJob`** : le modèle porte encore le drapeau `Reset` et sa propriété « un reset
survit à un crash » ; le reset de la migration a été supprimé le 11 novembre 2026 (`MIG-16`), si bien
que seules les configurations sans reset (`NoReset`) décrivent encore le code — le modèle n'a pas été
modifié.

**Note sur `CoalesceRace`** : rendre la clé à la réservation (`FIX=1`), y ajouter le verrou de la
ligne en attente (`FIX=2`), puis la réinsertion quand la clé a été rendue (`FIX=4`, le correctif
exact de `NOTIF-10`) laisse l'invariant violé : l'événement suivant se compare à un état que les
inscrits n'ont jamais reçu. `FIX=3` (ligne marquée et remise en file) et `FIX=5` tiennent ; `FIX=5`,
la clé tenue jusqu'au commit d'un fan-out qui verrouille sa ligne avant de lire la sortie, est le
code depuis `NOTIF-11` (22 décembre 2026).
