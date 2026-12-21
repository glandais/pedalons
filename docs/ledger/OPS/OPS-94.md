---
id: OPS-94
title: "Une version précédente ne redémarre pas sur un schéma migré par la suivante (validation Flyway)"
status: done
size: "S"
e2e: none
recette: none
done: 2026-12-21
---

## Livré

`OPS-94` **Une version précédente ne redémarre pas sur un schéma migré par la suivante** (2026-12-21, documentation seule) — constaté
le 2026-12-20 : le backend `21.20.0` (migrations jusqu'à `V136`), démarré sur une base où `V137` et `V138` sont passées, s'arrête
sur `FlywayValidateException` (« Detected applied migration not resolved locally: 137 »). `docs/OPERATIONS.md` donnait pourtant
le retour arrière pour possible.

**Décision du propriétaire : garder ce refus.** On ne revient pas à une version d'avant une migration, on corrige en avançant.
« Rolling updates and rollback » le dit, et les tableaux de retour arrière des lots OAuth et des domaines d'équipe sont corrigés.
**À ne pas défaire** : pas de `quarkus.flyway.ignore-migration-patterns=*:future`.

Un conteneur déjà en service n'est pas touché, donc le recouvrement d'un déploiement progressif tient ; l'ancienne version ne
redémarrerait pas si elle tombait pendant cette minute. Constaté sur la pile e2e, non rejoué sur le serveur.
