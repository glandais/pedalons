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
conteneur static-map 1.0.0 des tests (`StaticMapTestResource`) y prend un cœur entier et 4 à 18 s par image. Une création
de parcours en dessine deux et dépasse les 30 s de RestAssured : `RouteWaypointsResourceTest` et `GpxPreviewResourceTest`
tombent en `SocketTimeoutException`, un nombre variable de fois, et la suite complète passe d'environ 10 minutes à plus
d'une heure et demie. Constaté aussi sur `f4f5b2dee`, donc sans lien avec le code du jour. Contournement :
`mvn test -Dquarkus.http.test-timeout=180s`. À faire : remplacer static-map par un faux service dans les tests qui ne
regardent pas la vignette.

Même cause côté produit, à mesurer en production : enregistrer une sortie dont un parcours change attend le dessin de ses
deux vignettes avant de répondre (`RideService`, `ThumbnailService`). Sur la pile e2e d'optiplex, 6 à 7 s contre 57 ms sans
parcours ; la feuille de sortie reste sur « Enregistrement… » d'autant. Dessiner après la réponse supprimerait l'attente.

Le 11 décembre 2026, dix e2e web tombaient pour la même raison (enregistrement d'un parcours court : 2,8 s en médiane et
jusqu'à 7 s par vignette sur optiplex) : `planner-quota`, `free-tier-limits`, `flow-routes`, `gpx-planner`. Leurs délais
sont allongés et leurs parcours de remplissage dessinés sur 4 km ; à reprendre si le dessin passe après la réponse.
