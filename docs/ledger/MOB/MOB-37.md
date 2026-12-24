---
id: MOB-37
title: "Les tests Patrol la nuit sur un émulateur Android : passage de nuit rétabli, premières nuits à surveiller"
status: open
group: "Couverture e2e Patrol — ce que les tests ne couvrent pas encore"
kind: recette
priority: P2
e2e: none
verified: 2026-12-24
recette: prod:todo
---

## Reste à faire

`MOB-37` **Surveiller les premières nuits.** Le passage de nuit (03:47 UTC) est rétabli depuis le 2026-12-19, après un
seul passage complet vert (run 50480059845). Chacun des six précédents avait montré un échec différent : un test
fragile peut encore apparaître. À regarder :

- le déclenchement de nuit lui-même, qui n'a pas les réglages du lancement à la main et prend les mêmes par défaut ;
- l'échec « A SemanticsHandle was active » sur le premier test d'un lot (voir plus bas), corrigé sans avoir pu être
  reproduit ;
- un gel de l'émulateur (`device offline`), dont la cause profonde reste inconnue.

Une semaine de nuits sans échec dû à l'émulateur ou au lancement ferme l'entrée.

Ouvert : à 320 points de large, l'écran de `user_timezone_test` déborde de 32 pixels, un petit défaut de l'app.

iOS n'est pas couvert : il faudrait un runner macOS, et la pile Docker dessus.

**Relevé le 2026-12-22** : la nuit du 20 est verte. Celle du 21 échoue sur un test, `ride_solo_group_test` (lot 3) : après « Quitter le
groupe », le bouton pour rejoindre n'apparaît pas en dix secondes. Les deux nuits, l'émulateur est allé au bout. Celle du 22 est verte.
Cause probable de l'échec du 21 : le défaut corrigé le 22 par `MOB-293` (`3479ffa66`), une relecture ancienne de la sortie prise pour la nouvelle
après « Rejoindre » ou « Quitter » ; pas reproduit.

**Relevé le 2026-12-24** : les nuits du 23 et du 24 sont vertes, soit trois de suite depuis celle du 21. La semaine n'est pas écoulée.

## Livré

**Premier passage complet vert** (2026-12-19, run 50480059845) : 113 verts, 1 sauté, 0 échec sur 114, quatre lots de 13
à 18 minutes de tests.

**À pleine définition, l'émulateur du workflow meurt au bout de quelques minutes.** Premiers passages le 2026-12-18. Le matin, les
quatre lots se sont arrêtés au démarrage de la pile, faute de clé Stadia (`OPS-87`, corrigé). Au second
(run 50328646181), la pile et l'émulateur démarrent, puis l'émulateur passe `device offline` après 2 à 8 minutes sur
les quatre lots : 15, 3, 14 et 1 tests verts, 33 sur 113, aucun échec d'un test. Chaque fois sur une page qui peut montrer une
carte (parcours, sortie, sortie, annonce). Les mêmes tests passent le même jour sur le Pixel et le simulateur iOS,
sauf `rich_editor_table_test` (`MOB-271`).

Troisième passage (run 50334593809), avec le relevé de la machine que `patrol_ci.sh` écrit depuis (`host.txt`, et
`host-post-mortem.txt` en cas d'échec) : **la mémoire est hors de cause** (plus de 5 Go libres, rien de tué par le
noyau). L'émulateur se fige d'un coup à l'ouverture d'une page à carte, reste inactif environ une minute, puis se
ferme. Premier suspect : le rendu logiciel (`-gpu swiftshader_indirect`, le défaut de l'action).

`patrol.yml` prend donc, au lancement à la main, le rendu (`gpu`), les cœurs (`cores`), le build de l'émulateur
(`emulator_build`), la version d'Android (`api_level`), l'écran (`profile`), les animations (`disable_animations`) et
les lots (`shards`). Réglages essayés le 2026-12-18 qui ne tiennent pas :

- **`swangle`, 4 cœurs** (run 50343873216, lots 1 et 2) : pire, figé en moins de 2 minutes, aucun test vert.
- **`swiftshader_indirect`, 2 cœurs** (run 50343878792) : lot 3 figé après 11 minutes et 15 tests verts, avec 5,7 Go
  libres. Le lot 4 n'a rien exécuté (téléchargement d'une image Docker en panne).
- **`lavapipe`, 4 cœurs** (run 50392458036, lots 2 et 4) : figé aussitôt, aucun test vert. L'émulateur passe alors par
  `swangle` pour OpenGL.
- **Émulateur 37.1.11** (build 15917651, run 50392453862) : lots 2, 3 et 4 figés après 6, 15 et 3 tests verts, plus de
  5 Go libres. Le lot 1 n'a rien exécuté (Maven Central a refusé un téléchargement, 429).
- **Android 34** (run 50395989317) : lots 2 et 4 figés aux mêmes tests, après 6 et 3 verts. Les lots 1 et 3 n'ont pas
  compilé (NDK incomplet sur le runner, 429).
- **Android 34, écran par défaut (320 × 640)** (run 50399368936) : le gel recule. Lot 4 figé après 17 verts et 3 échecs,
  lot 2 après 6 verts et 1 échec.

**Premier réglage qui tient : Android 34, écran par défaut, animations coupées** (run 50403056436, lots 2 et 4). Les
deux lots vont au bout, émulateur vivant : 47 verts, 9 échecs sur 57 tests. Moins il y a à dessiner, plus l'émulateur
tient. Plusieurs échecs viennent de l'écran de 320 points (élément sorti de l'écran, ligne qui déborde) ; les autres
n'ont pas été examinés : `calendar`, `profile_preferences`, `route_generator`, `team_invitation_accept`, `post_editor`,
`ride_group_view`, `route_retouch`, `team_reports`, `user_timezone`.

Le lien avec la carte n'est pas prouvé : dans trois des neuf gels en `swiftshader_indirect`, le logcat montre MapLibre
démarré 0 à 5 secondes plus tôt ; dans les six autres, rien juste avant.

Les tests de [flutter-maplibre](https://github.com/maplibre/flutter-maplibre) (`.github/workflows/ci.yml`) passent sur
GitHub avec le même émulateur 37.3.10 et le même rendu (34 jobs verts, 2 en échec, 4 annulés sur leurs 40 derniers).
Ce qui diffère : Android API 34, écran et mémoire par défaut, animations coupées, pas de pile Docker à côté, une seule
app pour tous les tests, sans Patrol. HCPP est hors de cause : il exige Vulkan, et l'app tourne en OpenGL ES ici.

**Réglage retenu, par défaut depuis le 2026-12-19 : `pixel_7_reduit`, animations coupées, Android 36** (run
50407714448). La mise en page du Pixel 7 (411 × 914 points) en 540 × 1200, quatre fois moins de pixels à dessiner. Les
quatre lots vont au bout, émulateur vivant : 107 verts, 6 échecs, 1 sauté sur 114, de 13 à 18 minutes de tests par lot.
La cause profonde du gel reste inconnue.

Les échecs restants viennent surtout des tests, et changent d'un passage à l'autre. Corrigés le 2026-12-19, au fil de
six passages avant le premier entièrement vert :

- **Un élément sorti d'un écran plus court** (l'encoche de l'émulateur y raccourcit les pages) : `calendar`,
  `calendar_trip`, `team_reports`, `post_editor`, `ride_climbs`, ainsi que `route_retouch` et `route_generator`, où la
  personne non plus ne voit pas le message (`MOB-280`). `scrolledTo`
  (`patrol_test/modules/module.dart`) cherche maintenant aussi vers le haut.
- **Une lecture trop tôt** : `routes_visibility`, `team_tags_filter`, `route_climbs`, et `rich_editor_table`, qui montre un vrai défaut de
  l'app (`MOB-279`).
- **Maven Central** refuse des téléchargements aux adresses de GitHub (429) : au moins un lot non compilé dans quatre
  passages. Gradle ne lui demande plus le moteur de Flutter (`mobile/android/build.gradle.kts`), et le workflow lit la
  copie de Maven Central tenue par Google (`mobile/tool/maven_mirror.init.gradle`).

**Le premier test d'un lot échoue parfois** sur « A SemanticsHandle was active at the end of the test », toutes ses
étapes vertes (`account_deletion_test`, `ad_contact_delivery_failed_test`, puis `ad_author_test`, seul échec du passage
50470025881 : 112 verts, 1 échec, 1 sauté). Lu dans le code : Android active l'accessibilité entre le moment où Flutter
compte ses poignées et celui où Patrol neutralise ce rappel. `patrol_test/common.dart` le neutralise dès la déclaration
du test. Non reproduit à la demande ; pas revu sur les trois passages suivants.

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
