---
id: MOB-95
title: "La météo sur la carte : recette sur appareil des paliers 1 à 3"
status: open
size: "S"
group: "Cartes : maplibre 0.4, contrôles, météo et points de parcours"
kind: recette
priority: P2
e2e: none
recette: android:todo ios:todo
verified: 2026-11-29
---

## Reste à faire

`MOB-95` **La météo sur la carte : ce qui reste de la recette sur appareil des paliers 1 à 3 (S)** — `MOB-91` à
`MOB-94`, plan [`2026-10-24-weather-on-map.md`](../../plans/archive/2026-10-24-weather-on-map.md). Vus le 16 novembre 2026 sur un Pixel 6a (Android, app 1.2.0 build 107 du Play Store, prod, compte de démonstration simple membre : sombre, impérial, fuseau Africa/Juba, français) : les
pastilles (en degrés Fahrenheit) et la goutte sur un vrai parcours, le toucher d'une pastille et sa feuille de détail,
le gris du vent de travers lisible sur le fond sombre, la légende et son crédit Open-Meteo, le voyage au trait coloré
et l'étape avec ses pastilles et sa légende. Un défaut sorti dans `MOB-175` : la carte ne se déplace pas autour de la
pastille touchée, qui reste sous la feuille. La pastille à 130 % de texte et le gris du vent de travers sur fond clair ont été vus au second passage.
**Restent** : les flèches sur une carte tournée à deux doigts, les liens du ⓘ, le curseur sur le tracé coloré, un parcours à plusieurs traces, un voyage
de beaucoup d'étapes, et iOS.

**Recette Android du 29 novembre 2026** (Pixel 6a, app debug 1.3.0 build 116, pile e2e d'optiplex, `organisation@recette.test` sauf mention) — en clair et en impérial, le gris du vent de travers sur le tracé se lit. **Défaut** sorti dans `MOB-197` : la barre
d'exposition au vent manque. Restent les flèches sur une carte tournée, les liens du ⓘ, le curseur sur le tracé
coloré, un parcours à plusieurs traces, un voyage de beaucoup d'étapes, et iOS.
