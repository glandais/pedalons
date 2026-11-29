---
id: WEB-61
title: "Météo des sorties : recette navigateur de ce que `WEB-94` n'a pas vu"
status: open
size: "S"
group: "Météo : ce que la recette navigateur n'a pas vu"
kind: recette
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

## Livré

L'e2e, le 29 novembre 2026, dans `frontend/e2e/weather.e2e.ts` (cache rempli par SQL, voir `WEB-133`) : le bloc
« Météo au départ » (`RideWeatherSection`) d'une sortie à deux groupes, les lignes des cartes de groupe
(`GroupWeatherLine`) avec l'alerte de pluie de chacun, le mode sombre (par émulation du schéma, sans comparaison
d'image), une sortie dont les cellules ne sont pas encore récupérées (« Réessayer »), les lignes des cartes d'étape,
la page d'étape et un voyage à une étape. Vert sur desktop et mobile. Non couvert : la carte d'une sortie à un seul
groupe. Ce qui reste est à voir à l'œil.
