---
id: OPS-90
title: "Points de parcours sur un Garmin Edge par la Courses API, puis le drapeau en production"
status: open
size: "S"
kind: recette
priority: P3
recette: garmin:todo
verified: 2026-12-18
---

## Reste à faire

`OPS-90` **Points de parcours sur un Garmin Edge par la Courses API, puis le drapeau en
production** (C3a du [plan de l'éditeur](../../plans/archive/2026-10-17-editeur-parcours-web.md), sorti de `WEB-100` le 18 décembre 2026) — le backend
envoie les points de parcours à Garmin Connect (`geoPoints[].information`, C3c, `API-134`), mais
derrière `pedalons.gps.garmin.course-points.enabled`, désactivé (`GARMIN_COURSE_POINTS_ENABLED`,
`false` par défaut) : la spécification de la Courses API utilisée est une copie non officielle
([étude des points de parcours](../../research/2026-10-20-points-de-parcours.md), §11). À faire :
pousser un parcours aux douze types vers un vrai Edge, vérifier types, noms (15 caractères) et
alertes à l'approche, puis passer le drapeau à `true` en staging et en production. Le Karoo est vu
(20 octobre 2026) ; Wahoo est `OPS-91`.
