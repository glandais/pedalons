---
id: API-17
title: "`?format=polyline` sur la géométrie de parcours"
status: out
group: "Petites évolutions d'API qui suppriment chacune une dégradation nommée"
---

## Écarté

**Écarté le 2026-12-21** (décision du propriétaire) : aucune mesure ne montre un besoin. À rouvrir sur une mesure réelle d'une gêne.

*Relu le 20 décembre 2026 : aucun `format=polyline` sur la géométrie des parcours (seuls les DTO du générateur et de la retouche portent une polyline6), aucune mesure faite ; texte inchangé.*

| ID | Manque | Écrans | Dégradation actuelle |
|---|---|---|---|
| `API-17` | `?format=polyline` sur la géométrie de parcours | — | La géométrie stockée est déjà allégée à l'import (`API-40` : 681 points et 65 Ko pour le parcours médian) ; ~÷4 sur le poids, au prix d'un décodeur Dart. **À rouvrir seulement sur une mesure réelle** — aucune n'a été faite au 16 octobre 2026 ; sans mesure, candidat à « Délibérément dehors » (décision du propriétaire) |
