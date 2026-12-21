---
id: MOB-52
title: "Météo : garder ou non la ligne « Météo dès le … » sur les cartes du fil"
status: open
size: "S"
group: "Refonte de l'affichage : recette sur Pixel du 16 novembre 2026"
priority: P3
e2e: none
recette: none
kind: code
verified: 2026-12-21
---

## Reste à faire

**Décidé le 2026-12-21** (propriétaire) : retirer la ligne « Météo dès le … » des cartes du fil ; la page de la sortie continue de le dire.

`MOB-52` **Météo : garder ou non la ligne « Météo dès le … » sur les cartes du fil (S)** — la météo des
sorties de `MOB-51` a été refondue par `MOB-67` et `MOB-69`, puis par `MOB-134` : une seule
section Météo (`WeatherSection`) sur la page groupe, la sortie solo ou sans groupe et l'étape ;
`stage_weather_page.dart` et `stage_weather_card.dart` sont retirés, et avec eux les clés
`keys.ride.weather*` en double. Leur recette est celle de `MOB-135`. À trancher avec le
propriétaire : garder la ligne « Météo dès le … » (`NOT_YET_AVAILABLE`) sur les cartes du fil,
qui ajoute une ligne à toutes les sorties à plus de 7 jours (`RideWeatherSummaryLine.shows`, appelé par `next_ride_card.dart` et `publication_card.dart`). C'est
tout ce qui reste ici, d'où `kind: decision` (relu le 28 novembre 2026).

Relu le 20 décembre 2026 : `RideWeatherSummaryLine.shows` est toujours appelé par `next_ride_card.dart` ; rien n'a été tranché.
