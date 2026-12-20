---
id: MIG-2
title: "Redirections 302 → 301"
status: open
group: "Mise en production"
kind: externe
priority: P3
e2e: none
recette: none
verified: 2026-12-20
---

## Reste à faire

`MIG-2` **Redirections 302 → 301** : une fois les bascules stabilisées, poser
`PEDALONS_REDIRECT_STATUS=301` côté biketeam. Pas avant : un 301 est mis en cache par les
navigateurs et ne se rattrape pas.

Constaté le 2026-12-20 : biketeam tourne toujours et des migrations en direct ont encore lieu (48 réussies en production) ; le réglage `PEDALONS_REDIRECT_STATUS` est côté biketeam, hors de ce dépôt et non lu. Le texte reste vrai.
