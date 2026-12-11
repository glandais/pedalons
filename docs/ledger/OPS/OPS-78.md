---
id: OPS-78
title: "Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette"
status: open
size: "S"
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-11
---

## Reste à faire

`OPS-78` **Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette** — relevé le 8 décembre 2026 : le
conteneur static-map 1.0.0 des tests y prend un cœur entier et 4 à 18 s par image. Une création
de parcours en dessine deux et dépasse les 30 s de RestAssured : `RouteWaypointsResourceTest` et `GpxPreviewResourceTest`
tombent en `SocketTimeoutException`, un nombre variable de fois, et la suite complète passe d'environ 10 minutes à plus
d'une heure et demie. Constaté aussi sur `f4f5b2dee`, donc sans lien avec le code du jour. Contournement :
`mvn test -Dquarkus.http.test-timeout=180s`. Depuis le 11 décembre 2026, les tests ne dessinent
plus deux fois la même vignette (voir « Livré ») ; reste à relancer la suite sur optiplex.

Même cause côté produit, à mesurer en production : enregistrer une sortie dont un parcours change attend le dessin de ses
deux vignettes avant de répondre (`RideService`, `ThumbnailService`). Sur la pile e2e d'optiplex, 6 à 7 s contre 57 ms sans
parcours ; la feuille de sortie reste sur « Enregistrement… » d'autant. Dessiner après la réponse supprimerait l'attente.

Le 11 décembre 2026, dix e2e web tombaient pour la même raison (enregistrement d'un parcours court : 2,8 s en médiane et
jusqu'à 7 s par vignette sur optiplex) : `planner-quota`, `free-tier-limits`, `flow-routes`, `gpx-planner`. Leurs délais
sont allongés et leurs parcours de remplissage dessinés sur 4 km ; à reprendre si le dessin passe après la réponse.

## Livré

Tests backend plus rapides (2026-12-11), production inchangée. Sur le poste de développement, `RouteWaypointsResourceTest`
passe de 56 s à 36 s et la suite complète (5574 tests) de 14 min 03 à 10 min 35.

- `TestContainers` démarre PostgreSQL, MinIO, imgproxy et static-map ensemble, pendant que Quarkus construit
  l'application (`TestContainersPreStart`, dès que JUnit reçoit une classe `@QuarkusTest`). Ils remplacent les Dev
  Services. Rien ne les arrête : Ryuk les retire après la JVM. Les données de PostgreSQL et de MinIO sont en mémoire.
- `StaticMapCache` garde les réponses de static-map : 877 demandes sur 933 évitées dans la suite, 56 images gardées, moins
  de 3 Mo, d'où l'absence de borne. Les rendus restent vrais.
- Profil Maven `single-test`, actif avec `-Dtest=…` : C1 seul. À ne pas étendre à la suite complète, qu'il rallonge de
  plus de 2 min.
- Essayés et écartés : archive CDS (plus lente), ramasse-miettes série ou parallèle (aucun gain).
