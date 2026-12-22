---
id: MIG-8
title: "Après l'arrêt de biketeam"
status: open
group: "Mise en production"
kind: code
priority: P3
e2e: web:todo
recette: none
verified: 2026-12-22
---

## Reste à faire

`MIG-8` **Après l'arrêt de biketeam** : retirer la migration en direct (endpoints internes,
worker, les cinq variables, la page `biketeamMigration`, les codes `BIKETEAM_*`, peut-être
`biketeam_migrations`, l'entrée `biketeamMigration` de `frontend/e2e/routes-render.e2e.ts`),
**sans** retirer `biketeam_migration_map`, dont dépendent encore
`UserTeamRepository.findMigratedTeamsAdministeredAlone` (décision 22, refus de supprimer le compte
du seul admin d'une équipe migrée) et `BiketeamMigrationMapRepository.isMigratedTeam` (garde de
`TeamService.delete`, `MIG-5` et `MIG-18`). Archiver alors le plan, qui reste jusque-là le contrat
en vigueur. Bloqué tant que biketeam tourne : rien à coder avant son arrêt.

Constaté le 2026-12-20 : biketeam tourne encore (ses bases `biketeam-production` et `biketeam-staging` sont sur le serveur) et la migration en direct reste configurée en production (les variables `PEDALONS_BIKETEAM_*` sont posées ; 48 migrations `SUCCEEDED` dans `biketeam_migrations`). Rien à retirer pour l'instant.
