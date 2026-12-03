---
id: OPS-75
title: "Après le rebase de NOTIF-15 : une base qui a appliqué l'ancienne V102 refuse de démarrer ; le banc static-map est resté en 2.9.1"
status: open
size: "S"
kind: recette
priority: P3
e2e: none
recette: prod:todo
verified: 2026-12-03
---

## Reste à faire

`OPS-75` **Après le rebase de NOTIF-15 : une base qui a appliqué l'ancienne V102 refuse de démarrer ; le banc static-map est resté en 2.9.1** — - **Flyway.** Les migrations de `NOTIF-15` ont été renumérotées V104 et V105 (`e6c199006`). Une base qui aurait appliqué l'ancien `V102__notification_expires_at` d'avant le rebase (staging, pile locale, pile e2e) verrait un checksum différent pour la version 102 et Flyway refuserait de démarrer. À vérifier sur le staging et les piles locales ; la production n'est concernée que si la branche y a été déployée. À savoir aussi : dans V104, `CREATE INDEX` tourne dans la transaction de l'`ALTER TABLE`, donc sous verrou exclusif, négligeable tant que `notifications` reste petite.
- **Banc static-map.** `tools/static-map-eval` est entré dans le dépôt avec le commit qui passe la production à `@versatiles/png-renderer` 2.10.0 (`1b4f67bd2`), mais reste épinglé en 2.9.1 et compare toujours à tileserver-gl, retiré depuis. Les mesures citées (rendu identique sur 12 vues, tas entre 38 et 42 Mo) ne se refont pas avec ce qui est commité, et aucun test ne compare une image de référence. À faire : aligner le banc sur 2.10.0 ou le dire abandonné dans son README.


Source : revue en lecture seule du 3 décembre 2026 (sous-agents, rien d'exécuté). État des bases non vérifié.
