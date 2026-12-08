---
id: MIG-9
title: "Purge physique des équipes à la corbeille"
status: done
group: "Autour de la migration"
done: 2026-12-08
e2e: none
recette: none
---

## Livré

`MIG-9` **Purge physique des équipes à la corbeille** (2026-12-08, opération faite à la main en
production, sans code ni changement de contrat) — les neuf équipes à la corbeille ont été effacées :
les copies de `n-peloton` et `gaby` laissées par les resets de migration (option supprimée par
`MIG-16`), `gaby-test1` et six anciennes copies des équipes de démonstration des stores. Sont partis
4 025 lignes `team_entities`, 16 697 assets et autant de fichiers S3 (environ 2 Go), avec leurs
groupes, participations, commentaires, lieux, tags, modèles et adhésions. Aucun compte n'a été
supprimé.

**Méthode, à reprendre si le cas revient** : vérifier d'abord qu'aucune équipe vivante ne référence
un contenu, un lieu, un modèle ou un tag des équipes visées ; supprimer en une seule transaction SQL,
sur une liste d'identifiants figée, répétée avec `rollback` avant le `commit`, qui s'annule si une
équipe de la liste n'est plus à la corbeille ou si les comptes des autres équipes bougent ; effacer
ensuite les préfixes S3 `assets/<TSID de l'équipe>/` avec `mc` (le SQL ne déclenche pas
`AssetRemoveListener`). Contrôle final : autant d'objets sous `assets/` que de lignes `assets`
(22 087 des deux côtés).

**Décisions** : le journal `biketeam_migrations` est conservé, `target_team_id` passé à `null` sur les
cinq lignes qui visaient une équipe purgée (le code lit déjà ce cas). Les signalements des équipes
purgées sont partis avec elles, par la cascade de la clé étrangère.

**Limite** : il n'y a toujours pas de purge automatique ; une équipe supprimée depuis reste à la
corbeille, avec ses fichiers.
