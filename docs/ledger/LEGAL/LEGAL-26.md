---
id: LEGAL-26
title: "Revêtement des parcours : ODbL et mention de VersaTiles côté serveur"
status: open
size: "S"
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-08
---

## Reste à faire

`LEGAL-26` **Revêtement des parcours : ODbL et mention de VersaTiles côté serveur (S)** —
deux points relevés par `API-150`, à instruire. (1) Le backend stocke par parcours des plages
typées tirées d'OSM (`TrackSurfaceDocument.ways` : structure, revêtement, type de voie) ; le
contrat d'osm-route-details (§4.7) rappelle qu'un client qui accumule ses réponses en base de
segments relève du partage à l'identique de l'ODbL (déjà vrai avec osm-surface depuis
`OPS-57`) : dire si c'est une base dérivée et ce que ça implique, ou réduire ce qui est gardé.
(2) La politique ne cite VersaTiles que comme fond de carte côté client, alors que le serveur
lui demande des tuiles sur l'emprise des parcours : réglé le 8 décembre 2026 pour le revêtement
(osm-route-details lit une copie locale, `OPS-58`), encore vrai pour les vignettes, que static-map
dessine sur les tuiles publiques (`OPS-72`). Parité FR/EN. Décision du
7 novembre 2026 : noter, ne rien changer pour l'instant.
