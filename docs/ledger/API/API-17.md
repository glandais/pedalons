---
id: API-17
title: "`?format=polyline` sur la géométrie de parcours"
status: open
group: "Petites évolutions d'API qui suppriment chacune une dégradation nommée"
kind: decision
priority: P3
e2e: none
recette: none
verified: 2026-11-29
---

## Reste à faire

| ID | Manque | Écrans | Dégradation actuelle |
|---|---|---|---|
| `API-17` | `?format=polyline` sur la géométrie de parcours | — | La géométrie stockée est déjà allégée à l'import (`API-40` : 681 points et 65 Ko pour le parcours médian) ; ~÷4 sur le poids, au prix d'un décodeur Dart. **À rouvrir seulement sur une mesure réelle** — aucune n'a été faite au 16 octobre 2026 ; sans mesure, candidat à « Délibérément dehors » (décision du propriétaire) |
