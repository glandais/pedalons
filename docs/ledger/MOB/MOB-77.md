---
id: MOB-77
title: "Éditeur de sortie, modèles et parcours : recette sur appareil"
status: done
size: "S"
group: "Éditeurs dans l'app : recette, tests Patrol et restes"
e2e: mobile:green
recette: android:done ios:done
done: 2026-12-08
---

## Livré

`MOB-77` **Éditeur de sortie, modèles et parcours : recette sur appareil finie** (8 décembre 2026, simulateur iPhone 17 Pro Max ; Android les 16
et 29 novembre) — sur iOS : « Charger un modèle », création, image de la photothèque, modification, suppression ; parcours importés par le
vrai sélecteur de Fichiers, un puis deux à la fois. Quatre formes de GPX acceptées, fabriquées à l'image de celles d'un compteur Garmin
(capteurs compris) et d'outils (GPX 1.0 en `<rte>`, UTF-8 avec BOM, deux traces). Pas revus à la main sur iOS : la pièce jointe, la
restauration et le refus d'un simple membre, vus sur Android et couverts par Patrol.

Corrigés : un fichier sans `<trk>` prend le nom de sa `<rte>` (`gpx_check_test.dart`) ; la zone annoncée aux outils d'accessibilité est
celle du bouton, plus toute la ligne (`PdlButton`, `pdl_button_semantics_test.dart`), d'où les touchers sans réponse de novembre.
