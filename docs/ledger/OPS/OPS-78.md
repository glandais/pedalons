---
id: OPS-78
title: "Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette"
status: open
size: "M"
kind: tests
priority: P3
e2e: web:todo
recette: prod:todo
verified: 2026-12-22
---

## Reste à faire

`OPS-78` **Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette** — relevé le 8 décembre 2026 : le
conteneur static-map 1.0.0 des tests y prenait un cœur entier et 4 à 18 s par image, et `RouteWaypointsResourceTest` et
`GpxPreviewResourceTest` tombaient en `SocketTimeoutException`. Ce volet est clos (voir « Livré », 2026-12-19).

Le dessin après la réponse est livré pour les sorties, les voyages et les parcours d'équipe. Ce qui reste est à lancer :

- **Suite backend du lot des parcours (2026-12-22), jamais lancée.** Le lot a été écrit sur le Mac mini, où `mvn test` est
  interdit : tout compile, rien n'a tourné. À lancer avant de fusionner : `RouteThumbnailRequestTest`,
  `SquareFrameTest`, `ThumbnailRequestTest`, `ThumbnailRefreshTest`, `ThumbnailBackfillTest`, `RouteTrackReplacementTest`,
  `MapThumbnailRendererTest`, `ElevationRefreshTest`, `RouteWaypointsResourceTest`, `GpxProcessingServiceTest`,
  `AssetServiceTest`, `ArchitectureTest`, puis la suite complète.
- **e2e web dont les délais sont à reprendre**, relevés sans les modifier, faute de pouvoir les lancer :
  - `ride-sheet-edge.e2e.ts:254` : 30 s et son commentaire « The save answers once the ride's two thumbnails are drawn »,
    sans objet depuis le 2026-12-19 ;
  - `planner-quota.e2e.ts:47` et `free-tier-limits.e2e.ts:61` : parcours de remplissage réduits à 4 km à cause du dessin ;
  - `flow-routes.e2e.ts:816` (20 s) et `:975` (45 s), `gpx-planner.e2e.ts:3011` (20 s) : attente de l'enregistrement ;
  - `help/find-route.help.ts:16` cherche les lignes par le texte de la vignette : la capture d'aide doit maintenant
    attendre le dessin.
- **Mesure en production** : l'enregistrement d'une sortie ou d'un parcours dont le tracé change ne doit plus attendre
  les deux rendus (6 à 7 s sur la pile e2e d'optiplex avant le lot des sorties), la vignette doit arriver par le signal
  `THUMBNAIL` sans recharger, et aucune demande ancienne ne doit rester (`thumbnail_requested_at` non nul).

## Livré

**Parcours d'équipe dessinés après la réponse (2026-12-22), contrat 22.6.0.** Dessin et import GPX, nouveau tracé,
duplication, proposition et retouche du générateur, aperçu transformé en parcours, migration biketeam : tous passent par
le même tronc, `GpxProcessingService`.

- `processGpxData` ne rend plus d'image ; `persistGpxData` inscrit la demande en dernier
  (`ThumbnailService.requestRouteThumbnails`), dans la transaction de l'enregistrement. Même colonne, même
  `ThumbnailRequestWorker`, même signal que les sorties ; aucune migration.
- La réponse porte l'emprise de la trace : sans vignette, `RouteDto.thumbnailExtent` est calculée (`SquareFrame`, la même
  géométrie que `squareFrame` de static-map 1.1.1) ; avec une vignette, même de l'ancien tracé, c'est celle de cette
  image. Elle n'est pas enregistrée, et une simple lecture avant le dessin répond sans emprise. Aucun client ne s'en
  sert encore sans image.
- Web : `MapThumbnailPlaceholder` tient la place de la carte, même boîte que l'image, dans `RouteThumbnail`,
  `RoutePickerBanner` et `RoutePreviewCard` (feuilles de sortie et de voyage), qui prennent l'autre teinte s'il n'y en a
  qu'une. `changeInvalidation.ts` relisait déjà ce qu'il faut sur `THUMBNAIL`.
- `hasThumbnail` : cette fiche disait que le planificateur et la feuille de sortie le lisaient. C'est faux : il n'existe
  que sur l'entité `GpxPreview`, ni dans `RouteDto` ni dans le web.
- Tests : `RouteThumbnailRequestTest`, `SquareFrameTest`, comparaison au vrai conteneur dans `MapThumbnailRendererTest`,
  `RouteThumbnail.test.tsx` ; `RouteTrackReplacementTest`, `ElevationRefreshTest` et `RouteWaypointsResourceTest`
  dessinent par `processDue`.
- À ne pas défaire :
  - `lockAssets` ne verrouille que les vignettes : le rattrapage HD et l'enregistrement des points tiennent la ligne du
    parcours puis réécrivent GPX filtré et FIT, l'ordre inverse du dessin, donc un interblocage possible ;
  - un enregistrement n'écrit jamais la ligne d'une vignette : `AssetService.updateAssets` ne renumérote plus les assets
    système et `RouteService.updateMedia` ne renomme plus les vignettes, que leur dessin nomme `<slug>.webp`. Sinon
    changer le titre pendant un dessin attend le rendu, finit en conflit ou s'interbloque ;
  - la file relit l'heure à chaque demande : avec une heure figée, une longue file posait des baux déjà échus ;
  - l'ancienne vignette reste jusqu'au nouveau dessin (`API-128`) : elle montre l'ancien tracé quelques secondes.
- Écarté : les **aperçus GPX sans équipe restent dessinés pendant la requête**. Ils n'ont pas de ligne `team_entities` où
  inscrire la demande (il faudrait une migration, une réservation et un abandon à part) ; leur image a une clé S3 fixe,
  qu'un dessin en retard pourrait écraser ; c'est l'image Open Graph d'un lien fait pour être partagé aussitôt.
- Limites acceptées : un lien de parcours partagé dans la seconde montre l'image par défaut ; dans l'app, rouvrir
  l'éditeur d'un parcours tout neuf peut montrer l'icône jusqu'à la prochaine lecture (`MOB-237`) ; après un changement
  d'adresse, la vignette garde l'ancien nom de téléchargement jusqu'au prochain dessin ; purger de la corbeille un
  parcours pendant les secondes de son dessin peut s'interbloquer (PostgreSQL annule l'un des deux) ; un gros import se dessine un parcours à la fois,
  le plus récent d'abord.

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
