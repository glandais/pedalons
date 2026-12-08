---
id: OPS-78
title: "Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette"
status: open
size: "S"
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-08
---

## Reste à faire

`OPS-78` **Tests backend de parcours trop lents sur optiplex : jusqu'à 18 s par vignette** — relevé le 8 décembre 2026 : le
conteneur static-map 1.0.0 des tests (`StaticMapTestResource`) y prend un cœur entier et 4 à 18 s par image. Une création
de parcours en dessine deux et dépasse les 30 s de RestAssured : `RouteWaypointsResourceTest` et `GpxPreviewResourceTest`
tombent en `SocketTimeoutException`, un nombre variable de fois, et la suite complète passe d'environ 10 minutes à plus
d'une heure et demie. Constaté aussi sur `f4f5b2dee`, donc sans lien avec le code du jour. Contournement :
`mvn test -Dquarkus.http.test-timeout=180s`. À faire : remplacer static-map par un faux service dans les tests qui ne
regardent pas la vignette.
