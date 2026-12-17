---
id: MOB-37
title: "Les tests Patrol la nuit sur un émulateur Android : premier passage sur GitHub à voir"
status: open
group: "Couverture e2e Patrol — ce que les tests ne couvrent pas encore"
kind: recette
priority: P2
e2e: none
recette: prod:todo
verified: 2026-12-17
---

## Reste à faire

`MOB-37` **Voir un premier passage sur GitHub.** Le workflow est écrit mais n'a jamais tourné : GitHub ne planifie et ne
propose à la main que ce qui est sur `develop`. D'ici là, les tests Patrol ne tournent qu'en local. Une fois fusionné :
Actions › Patrol › Run workflow, puis regarder ce que rien n'a pu prouver en local :

- **L'émulateur** : `/dev/kvm` ouvert, démarrage de l'image x86_64, tenue de ses quatre cœurs à côté de la pile, qui
  partage les quatre vCPU du runner.
- **Le disque** : l'étape « Disk and memory left for the emulator » affiche ce qu'il reste. S'il manque, retirer d'abord
  les outils du runner qui ne servent pas (.NET, Haskell).
- **Le compte** : 114 tests sur les quatre lots (29, 28, 28, 29), dont un sauté sur Android. La ligne « tests executed »
  de chaque lot ne compte pas les tests sautés : 113 au total.
- **La durée** : le nombre de lots vient d'une extrapolation (environ 95 min d'un seul tenant, d'après un seul test
  mesuré, `MOB-254`). Ajuster la matrice si un lot dépasse 45 min.
- **Les tests fragiles** en x86_64 avec rendu logiciel, et l'absence de relance.
- **L'artefact d'un échec** : capture, logcat et journaux de la pile dans `patrol-report-<n>`.

Un passage vert ferme l'entrée. iOS n'est pas couvert : il faudrait un runner macOS, et la pile Docker dessus.

## Livré

**Le workflow nocturne** (17 décembre 2026) — `.github/workflows/patrol.yml`, la nuit à 03:47 UTC et à la main, jamais
sur les PR (comme `AUD-3`). Un job construit les images ; quatre jobs construisent chacun leur APK, démarrent la pile
(`scripts/e2e.sh up`) et un émulateur (Pixel 7, API 36, `google_apis`, x86_64, 4 cœurs, 4 Go). Aucun secret, et la même
vérification que `e2e.yml` avant tout démarrage : les mails vont à mailpit seulement.

- **Découpage** dans `mobile/tool/patrol_ci.sh` (`list`, `build`, `test`), un fichier sur quatre de la liste triée.
- **Un seul test écarté**, `ride_participants_map_test` (`mobile/patrol_test/emulator_exclude.txt`) : la feuille de
  partage peut figer l'instrumentation et faire perdre le lot. Un test seulement fragile ne s'y met pas.
- **En cas d'échec** : rapport HTML, JUnit, captures (`screenshot_on_failure`, qui vaut aussi pour les passages Android
  locaux), sortie de Patrol, logcat et journaux de la pile, gardés 14 jours.
- **À ne pas défaire** : les trois délais emboîtés (55 min pour Patrol, 70 pour l'étape, 110 pour le job ; un job
  arrêté par son délai est annulé et ne publie rien), un lot sans test exécuté est rouge, le cache Gradle reste en
  lecture seule (`OPS-82`).

**Prouvé en local** (macOS, 17 décembre 2026) :

- `actionlint` et `shellcheck` sans remarque sur le workflow et le script.
- Quatre lots disjoints de 25 fichiers, dont l'union fait les 101 fichiers moins l'exclu. Un lot mal écrit, un exclu
  qui n'existe pas et un exclu sans motif sont refusés.
- `patrol_ci.sh build 1/4` avec la version de `patrol_cli` du lock (4.10.0) : les deux APK, en 94 s, caches remplis. Celui
  de l'app contient Flutter et MapLibre en x86_64.
- `patrol_ci.sh test` avec de faux `adb` et `timeout` : succès, échec, délai dépassé, aucun test et appareil physique
  donnent le bon verdict. Ni émulateur ni pile n'ont été démarrés, aucun test Patrol n'a tourné.
- L'image système x86_64 est au catalogue de Google, et le profil `pixel_7` dans `avdmanager`.
