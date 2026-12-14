---
id: OPS-83
title: "Fond cycling-style épinglé sur sa version exacte"
status: done
done: 2026-12-15
size: "S"
e2e: none
---

## Livré

`OPS-83` **Fond cycling-style épinglé sur sa version exacte** — les quatre URL jsDelivr de « Route » et
« Gravel » (`pedalons.map.styles[0|1]` dans `backend/src/main/resources/application.properties`) pointaient
sur la majeure, `@glandais/cycling-style@1`. jsDelivr sert une plage de versions avec
`max-age=604800` : la 1.2.0, publiée le 14 décembre 2026, n'arrivait chez un navigateur qui avait déjà
chargé la 1.1.1 qu'au bout de sept jours au plus (et le CDN lui-même garde la résolution douze heures).
Elles pointent désormais sur `@1.2.0`, une URL immuable (`max-age=31536000, immutable`) qui change à chaque
déploiement : la version prise est celle du commit déployé, pour le site comme pour l'application, qui
reçoivent ces URL par `/api/config` (les variantes par langue en sont dérivées par `MapStyleService`).

Décisions à ne pas défaire :

- **Jamais de plage (`@1`, `@latest`) ni la copie GitHub Pages** : celle-ci est republiée à chaque push sur
  `develop` de cycling-style, pas à ses releases, et ne garde aucune version antérieure pour revenir en
  arrière.
- **Prendre une release de cycling-style = changer les quatre URL** et redéployer le backend. Les
  vignettes suivent à part, par leur copie dans static-map (procédure de `docs/OPERATIONS.md`,
  « Thumbnail basemaps »).
