---
id: OPS-78
title: "Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette"
status: open
size: "M"
kind: code
priority: P3
e2e: web:todo
recette: prod:todo
verified: 2026-12-20
---

## Reste à faire

`OPS-78` **Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette** — relevé le 8 décembre 2026 : le
conteneur static-map 1.0.0 des tests y prenait un cœur entier et 4 à 18 s par image, et `RouteWaypointsResourceTest` et
`GpxPreviewResourceTest` tombaient en `SocketTimeoutException`. Ce volet est clos (voir « Livré », 2026-12-19).

Ce qui reste porte sur le produit :

- **Les parcours dessinent encore pendant l'enregistrement.** Enregistrer ou importer un parcours, et créer un aperçu GPX,
  attend toujours le dessin de ses vignettes (`GpxProcessingService`, ses propres transactions ; aperçus sans équipe, hors
  des lignes `assets`). La réponse porte l'emprise de la trace et `hasThumbnail`, que le planificateur et la feuille de
  sortie lisent aussitôt : ce n'est pas le même report sans risque que pour les sorties, il faut un lot à part.
- **e2e web dont les délais sont à reprendre.** `frontend/e2e/ride-sheet-edge.e2e.ts:254` (« The save answers once the
  ride's two thumbnails are drawn », attente de 30 s) n'a plus lieu d'être depuis le lot du 2026-12-19. Ceux des
  parcours (`planner-quota.e2e.ts:47`, `free-tier-limits.e2e.ts:58` et ses parcours de remplissage de 4 km,
  `flow-routes.e2e.ts:816` et `:975`, `gpx-planner.e2e.ts:2829`) restent nécessaires tant que le point précédent n'est
  pas fait.
- **Mesure en production** : l'enregistrement d'une sortie dont le parcours change ne doit plus attendre les deux
  rendus (6 à 7 s sur la pile e2e d'optiplex avant le lot, 57 ms sans parcours), et la vignette doit arriver par le signal
  `THUMBNAIL` sur une sortie ouverte, sans recharger.

Relu le 2026-12-20 : les trois points restent exacts. `GpxProcessingService` appelle toujours
`mapThumbnailRenderer.render` pendant l'enregistrement d'un parcours ; les cinq e2e de parcours cités sont aux mêmes
endroits et `frontend/e2e/ride-sheet-edge.e2e.ts:254` porte encore l'attente de 30 s et son commentaire « The save
answers once the ride's two thumbnails are drawn ». En production (lecture seule), la 21.25.0 est servie, les
migrations vont jusqu'à `V138` (`V135` appliquée) et aucune demande de vignette n'est en attente
(`thumbnail_requested_at` nul sur les 6 196 lignes de `team_entities`) : le dessin différé tourne sans file bloquée.
La mesure du temps d'enregistrement et du signal `THUMBNAIL` reste à faire à la main.

## Livré

**Sorties et voyages dessinés après la réponse (2026-12-19), contrat inchangé (21.17.0), aucun client modifié.**

- L'enregistrement d'une sortie ou d'un voyage (`RideService.create`/`updateRide`, `TripService.createTrip`/`updateTrip`)
  ne dessine plus rien : `ThumbnailService.requestDraw` / `requestRideThumbnails` / `requestTripThumbnails` inscrivent une
  demande, `team_entities.thumbnail_requested_at` (migration `V135`, colonne additive ignorée par la version
  précédente), dans la transaction de l'enregistrement — un rollback l'emporte. Sans aucun parcours, le chemin
  synchrone reste : il pose le tampon de version sans appeler static-map.
- Une sauvegarde qui ne change pas les parcours ne renouvelle pas une demande en attente qui n'a pas échoué
  (`ThumbnailService.awaited`) : sinon la sauvegarde automatique de la feuille (toutes les 2 s) rendrait périmé, donc
  annulé, chaque dessin en cours d'une sortie neuve tant que quelqu'un tape. Une demande en échec est renouvelée,
  comme l'ancien enregistrement retentait une vignette manquante.
- `ThumbnailRequestWake` réveille `ThumbnailRequestWorker` après le commit (une fois par transaction, rien sur
  rollback ; `pedalons.thumbnails.requests.wake.enabled`, coupé en `%test`), avec une repasse planifiée chaque minute.
- `ThumbnailRequestWorker` : un dessin à la fois par backend, la demande la plus récente d'abord. Réservation courte
  (`for update skip locked`) qui pose un **bail** de 5 min dans `thumbnail_retry_at`, puis dessin dans une transaction
  de 5 min au plus qui ne verrouille que les lignes `assets` de l'entité, jamais celle de la sortie : la sauvegarde
  suivante n'attend pas le rendu. Succès : la demande n'est effacée que si elle n'a pas été renouvelée entre-temps
  (`clearRequest … and thumbnail_requested_at = :seen`), sinon le dessin est annulé avec ses fichiers et la demande
  plus récente est dessinée ensuite ; puis `ChangeNature.THUMBNAIL` est émis dans la même transaction. Échec : la
  vignette fausse est retirée (« mieux vaut aucune vignette qu'une fausse »), l'échec est compté sur la même demande
  seulement (attente de 15 min doublée, abandon après 5 essais jusqu'au prochain enregistrement), `THUMBNAIL` est émis
  aussi. Un backend arrêté entre la réponse et le dessin laisse la demande en base : n'importe quel backend la reprend
  à la fin du bail.
- Le dessin ne change ni la `version` ni le `updated_at` de la sortie (pas d'`@OptimisticLock` à ajouter) : la sauvegarde
  automatique ne passe pas en conflit. Les vignettes ont pour auteur le créateur de l'entité
  (`AssetService.putStoredFile`/`persistAsset` avec auteur explicite), comme `redraw()`.
- `ThumbnailBackfill.claim` ne prend pas une entité dont la demande attend ; `announce` est passé dans
  `ThumbnailService`.
- Tests : `ThumbnailRequestTest` (11 cas : la réponse précède le dessin, réveil réel synchronisé par `CountDownLatch`
  sans `sleep` ; version et `updated_at` intacts ; rollback sans demande ; demande renouvelée pendant le dessin ; même
  parcours sans renouvellement ; échec, attente et reprise ; abandon ; bail en cours et bail échu ; voyage et ordre le
  plus récent d'abord ; sortie sans parcours), `ThumbnailRefreshTest` et `ThumbnailBackfillTest` dessinent par
  `ThumbnailRequestWorker.processDue`.
- À ne pas défaire : pas de verrou sur la ligne de la sortie pendant le rendu ; la demande et son effacement
  conditionnel en base (pas de file en mémoire) ; l'ancienne vignette gardée jusqu'au nouveau dessin, pour des URL
  stables (`API-128`).
- Limites acceptées : un visiteur hors de l'équipe ne reçoit pas le signal et voit la nouvelle vignette au chargement
  suivant ; pendant la minute d'un déploiement, un enregistrement sur l'ancienne version qui redessine en direct la même
  sortie peut échouer en verrouillage optimiste.

**Suite backend relancée (2026-12-19)**, sur le poste ideapad, jugé équivalent à optiplex, avant le lot ci-dessus :
6393 tests, 0 échec, 12 min 19, aucun `SocketTimeoutException` ; `RouteWaypointsResourceTest` 4,3 s,
`GpxPreviewResourceTest` 7,6 s. Le volet « tests backend trop lents » est clos.

**Tests backend plus rapides (2026-12-11)**, production inchangée. Sur le poste de développement, `RouteWaypointsResourceTest`
passe de 56 s à 36 s et la suite complète (5574 tests) de 14 min 03 à 10 min 35.

- `TestContainers` démarre PostgreSQL, MinIO, imgproxy et static-map ensemble, pendant que Quarkus construit
  l'application (`TestContainersPreStart`, dès que JUnit reçoit une classe `@QuarkusTest`). Ils remplacent les Dev
  Services. Rien ne les arrête : Ryuk les retire après la JVM. Les données de PostgreSQL et de MinIO sont en mémoire.
- `StaticMapCache` garde les réponses de static-map : 877 demandes sur 933 évitées dans la suite, 56 images gardées, moins
  de 3 Mo, d'où l'absence de borne. Les rendus restent vrais.
- Profil Maven `single-test`, actif avec `-Dtest=…` : C1 seul. À ne pas étendre à la suite complète, qu'il rallonge de
  plus de 2 min.
- Essayés et écartés : archive CDS (plus lente), ramasse-miettes série ou parallèle (aucun gain).
