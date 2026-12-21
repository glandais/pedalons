---
id: NOTIF-2
title: "Décision produit sur l'e-mail"
status: open
kind: decision
priority: P3
e2e: none
recette: none
verified: 2026-12-20
---

## Reste à faire

`NOTIF-2` **Décision produit sur l'e-mail** : `PEDALONS_NOTIFICATIONS_EMAIL_ENABLED` reste à
`false` en production (décision du 21 septembre 2026, « pas pour le moment »). L'activer,
c'est écrire aux équipes entières, en connaissant les défauts (annulations, voyages publiés).

Relu le 2026-12-20 : toujours désactivé. `pedalons.notifications.email.enabled=false` par défaut dans
`application.properties` (vrai seulement en `%dev` et `%test`), et le `.env` de production ne porte aucune clé
`NOTIFICATIONS`, donc le défaut s'applique (lecture seule sur l'hôte).

Si le canal est activé, remettre la promesse « notifications par e-mail » sur la page Fonctionnalités, d'où `WEB-292` l'a
retirée.
