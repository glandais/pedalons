---
id: MIG-17
title: "Supprimer les colonnes `dry_run` et `reset` de `biketeam_migrations`"
status: done
group: "Autour de la migration"
e2e: none
recette: none
done: 2026-12-07
---

## Livré

`MIG-17` **Supprimer les colonnes `dry_run` et `reset` de `biketeam_migrations`** — plus rien ne
les lisait ni ne les écrivait depuis `MIG-16` (contrat `14.0.0`) ; `V88` leur avait seulement donné
un défaut, pour la version précédente qui les écrivait encore pendant un déploiement progressif.
`V110__drop_biketeam_migration_options.sql` les supprime ; la requête de
[`MIGRATE_BIKETEAM.md`](../../MIGRATE_BIKETEAM.md) et la documentation de `BiketeamMigrationJob` ne
les mentionnent plus. Aucun changement de contrat.

Vérifié le 7 décembre 2026 : la production et la préproduction tournaient sur `215a0f5`, et toutes
les images gardées sur le serveur pour un retour arrière contenaient `MIG-16` (`33f03fe1c`). Ne pas
revenir à une version antérieure à ce commit : elle écrit encore ces colonnes.

Tests : la suite backend n'exécute pas Flyway (schéma créé par Hibernate en profil `%test`). `V1` à
`V110` ont donc été appliquées à la main, dans l'ordre, sur une base PostgreSQL 18 + PostGIS vide le
7 décembre 2026 : les deux colonnes ont disparu, le reste de la table est intact. Les tests de la
migration biketeam (`Biketeam*Test`) étaient verts le même jour.
