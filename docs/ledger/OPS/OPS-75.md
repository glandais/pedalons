---
id: OPS-75
title: "Après le rebase de NOTIF-15 : une base qui a appliqué l'ancienne V102 refuse de démarrer ; le banc static-map est resté en 2.9.1"
status: done
size: "S"
done: 2026-12-03
---

## Livré

`OPS-75` **Après le rebase de NOTIF-15 : une base qui a appliqué l'ancienne V102 refuse de démarrer ; le banc static-map est resté en 2.9.1** —
- **Flyway** : vérifié le 3 décembre 2026, la production, le staging et la pile e2e portent tous `102 ride route to groups`, puis `104`/`105` pour les notifications, avec les mêmes sommes de contrôle : aucune base n'a appliqué l'ancien `V102__notification_expires_at`. La pile locale `tribly-local` n'a pas été vérifiée (arrêtée) ; si elle l'avait appliqué, Flyway le dirait à son démarrage (checksum de la version 102).
- **Banc static-map** : décidé le 3 décembre 2026, `tools/static-map-eval` est déclaré figé dans son README : c'est l'évaluation du 1er décembre telle qu'elle a tourné (2.9.1, comparée à tileserver-gl, retiré depuis), gardée pour mémoire et non rejouable.
