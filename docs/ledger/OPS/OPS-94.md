---
id: OPS-94
title: "Une version précédente ne redémarre pas sur un schéma migré par la suivante (validation Flyway)"
status: open
size: "S"
kind: decision
priority: P2
verified: 2026-12-20
---

## Reste à faire

`OPS-94` **Une version précédente ne redémarre pas sur un schéma migré par la suivante (validation Flyway)** — constaté le 2026-12-20 en exerçant `V137` et `V138` (`API-306`). Le backend `21.20.0` (migrations jusqu'à `V136`), **démarré** sur une base où la version suivante a déjà appliqué `V137` et `V138`, s'arrête : `FlywayValidateException`, « Detected applied migration not resolved locally: 137 » (`quarkus.flyway.validate-on-migrate=true`, aucun `ignore-migration-patterns`, `backend/src/main/resources/application.properties`). Un conteneur déjà en service n'est pas touché, donc la minute de recouvrement d'un déploiement progressif tient ; mais un retour arrière (`docker service rollback`, `scripts/deploy.sh --rev`) vers une version d'avant une migration ne démarrerait pas, alors que `docs/OPERATIONS.md` (« Rolling updates and rollback ») le donne pour possible, et un conteneur de l'ancienne version qui redémarre pendant le recouvrement non plus. Non vérifié sur le serveur ni sur d'autres versions : à reproduire d'abord. À arbitrer : `quarkus.flyway.ignore-migration-patterns=*:future` (une version accepte un schéma plus récent qu'elle), ou garder le refus et corriger le runbook.
