---
id: WEB-61
title: "Météo des sorties : recette navigateur de ce que `WEB-94` n'a pas vu"
status: done
size: "S"
group: "Météo : ce que la recette navigateur n'a pas vu"
e2e: web:green
recette: browser:done phone-web:done
done: 2026-12-09
---

## Livré

`WEB-61` **Météo des sorties et des étapes : recette navigateur** — finie le 9 décembre 2026.

- Sortie à plusieurs groupes (`RideWeatherSection`, `GroupWeatherLine`), vue le 29 novembre 2026 (staging `94cf9b9`) au bureau, en
  clair et en sombre ; la météo de la page d'un groupe, le même jour sur un Pixel 6a.
- Étapes (`WEB-67`), vues le 9 décembre 2026 (staging `99a0540`, voyage de sept étapes) au bureau et au format téléphone émulé, en
  clair et en sombre : ligne des cartes d'étape, « Météo dès le … » pour une étape trop lointaine, page d'étape.

**Décidé le 9 décembre 2026, à ne pas défaire** : l'alerte reste « Pluie 70 % vers 10:00 » (`rides.weather.summary.rainAlert`).
« Averse 70 % », le mot de la maquette, est écarté : il perd l'heure et serait faux pour une pluie qui dure.

L'e2e, le 29 novembre 2026, dans `frontend/e2e/weather.e2e.ts` (cache rempli par SQL, voir `WEB-133`) : le bloc
« Météo au départ » (`RideWeatherSection`) d'une sortie à deux groupes, les lignes des cartes de groupe
(`GroupWeatherLine`) avec l'alerte de pluie de chacun, le mode sombre (par émulation du schéma, sans comparaison
d'image), une sortie dont les cellules ne sont pas encore récupérées (« Réessayer »), les lignes des cartes d'étape,
la page d'étape et un voyage à une étape. Vert sur desktop et mobile. Non couvert : la carte d'une sortie à un seul
groupe.
