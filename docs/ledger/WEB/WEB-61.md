---
id: WEB-61
title: "Météo des sorties : recette navigateur de ce que `WEB-94` n'a pas vu"
status: open
size: "S"
group: "Météo : ce que la recette navigateur n'a pas vu"
kind: recette
priority: P3
e2e: web:green
recette: browser:todo phone-web:todo
verified: 2026-11-29
---

## Reste à faire

`WEB-61` **Météo des sorties : recette navigateur de ce que `WEB-94` n'a pas vu (S)** —
`WEB-94` a refait la météo de la page d'un groupe (`GroupWeatherSection` pleine largeur sous
la grille statistiques/carte) et l'a vérifiée dans un navigateur sur une vraie sortie (clair,
sombre, 390 px) ; la disposition d'origine (bloc entre l'en-tête et la carte, frise
horizontale des points) n'existe plus sur cette page. Reste à voir dans un navigateur :
`RideWeatherSection` sur le détail d'une sortie à plusieurs groupes, la ligne météo des
cartes de groupe (`GroupWeatherLine`), et la météo des étapes (`WEB-67`) : bloc de la page
d'étape, ligne des cartes d'étape ; mode sombre et téléphone pour chacune. À trancher avec le
propriétaire : le libellé de l'alerte
(`rides.weather.summary.rainAlert`, aujourd'hui « Pluie 70 % vers 10:00 » ; la maquette disait
« Averse 70 % »).

**Vu le 29 novembre 2026** (staging `94cf9b9`, Chrome de bureau, 1349 px) sur « Recette 4 groupes » déplacée au
1ᵉʳ décembre : `RideWeatherSection` (« Météo au départ » du premier départ, 09:00, 5 °C couvert, ressenti 1 °C,
pluie 68 %, vent et rafales, lever et coucher, « Mise à jour à 08:21 ») et `GroupWeatherLine` sur chaque carte de
groupe (« 5–6 °C · ↑ 17 km/h · ⚠ Pluie 68 % vers 09:05 »), en sombre puis en clair ; le mode Météo de la carte
(pastilles, « Vent sur le tracé : Dos / Travers / Face », crédit). Restent la météo des étapes (le voyage de
recette est passé) et le libellé de l'alerte à trancher.

Au téléphone le même jour (Pixel 6a, Chrome 158, 411 px, au doigt par CDP, staging) : la météo de la page du groupe G2 (températures, pluie, vent
« Travers, puis face », marge de jour, frise heure par heure et son curseur) tient en deux colonnes à 411 px.

## Livré

L'e2e, le 29 novembre 2026, dans `frontend/e2e/weather.e2e.ts` (cache rempli par SQL, voir `WEB-133`) : le bloc
« Météo au départ » (`RideWeatherSection`) d'une sortie à deux groupes, les lignes des cartes de groupe
(`GroupWeatherLine`) avec l'alerte de pluie de chacun, le mode sombre (par émulation du schéma, sans comparaison
d'image), une sortie dont les cellules ne sont pas encore récupérées (« Réessayer »), les lignes des cartes d'étape,
la page d'étape et un voyage à une étape. Vert sur desktop et mobile. Non couvert : la carte d'une sortie à un seul
groupe. Ce qui reste est à voir à l'œil.
