---
id: API-77
title: "Météo sur Karoo et Garmin"
status: open
size: "M"
group: "Météo : ce qui suit `API-74`"
kind: code
priority: P3
e2e: none
recette: karoo:todo garmin:todo
verified: 2026-12-22
---

## Reste à faire

`API-77` **Météo sur Karoo et Garmin (M)** — `DeviceRideDto` ne porte rien ; à concevoir
(résumé seul, ou points de passage) avec les contraintes de taille des deux apps. Les aperçus
de lien (`og:`) ne portent **jamais** de météo. Le DTO appareil a grossi depuis
(« Prochaines sorties », `API-118` ; état de synchro, `API-121`), ce qui pèse sur le budget
de taille Garmin ; la vue « Prochaines sorties » est un endroit naturel pour l'afficher.

Relu le 2026-12-20 : `DeviceRideDto` et `DeviceRouteService` ne portent toujours aucune météo, et aucun commit météo n'a touché `karoo/` ni `garmin-app/` depuis le 29 novembre.
