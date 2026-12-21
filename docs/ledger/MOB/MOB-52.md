---
id: MOB-52
title: "Météo : garder ou non la ligne « Météo dès le … » sur les cartes du fil"
status: done
size: "S"
group: "Refonte de l'affichage : recette sur Pixel du 16 novembre 2026"
e2e: none
recette: none
done: 2026-12-21
---

## Livré

`MOB-52` **Météo : la ligne « Météo dès le … » retirée des cartes du fil** (2026-12-21, sans changement de contrat, décision du
propriétaire) — elle ajoutait une ligne à toutes les sorties à plus de 7 jours. Elle reste sur les pages de détail (groupes d'une sortie,
étapes d'un voyage), qui la demandent par `RideWeatherSummaryLine.announcesOpening`. **À ne pas défaire** : ce drapeau vaut faux par
défaut, les cartes ne le posent pas. Tests : `ride_weather_summary_line_test`, `card_gallery_defects_test`.
