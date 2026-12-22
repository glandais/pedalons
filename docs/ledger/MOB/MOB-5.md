---
id: MOB-5
title: "Exploration de parcours (21)"
status: done
group: "Recette sur une application qui tourne"
e2e: none
done: 2026-12-22
recette: android:done ios:done
---

## Livré

Recette Android du 11 décembre 2026 (debug) et du 12 décembre 2026 (**release**, Pixel 6a, pile e2e d'optiplex, 2 696
parcours fictifs recréés en base dans « Grand Peloton ») : la liste annonce « 2 696 parcours » et s'ouvre en lignes
(compact) sur une installation neuve, une recherche à 153 résultats repasse en vignettes ; la carte dessine toute la masse
sans plafond ni pilule de troncature ; toucher un tracé ouvre sa carte (nom, distance, dénivelé) **en release**, sans
`ClassNotFoundException` dans logcat ; le jeton renouvelé au-delà de quinze minutes ramène les tuiles (le 11). Sur iOS
(simulateur, debug) le 12 : liste compacte à 2 696, la masse entière sur la carte, un tracé touché ouvre sa carte.
« Les marqueurs au-dessus de la masse » n'a pas d'objet sur cet écran : `routes_map_view.dart` ne pose sur la carte ni
tracé sélectionné, ni marqueur, ni réticule, seulement la masse ; l'ordre des couches reste garanti par
`PdlMapController.setMassTileUrl` pour un écran qui en poserait.

**Corrigé le 2026-12-22** : le jeton des tuiles, qui vit quinze minutes, n'était redemandé qu'au retour d'arrière-plan. Sur une carte
laissée ouverte à l'écran, chaque déplacement après l'échéance recevait des 401 sans un mot, et seules les tuiles déjà chargées,
agrandies, restaient visibles. La carte le redemande maintenant à la fin d'un mouvement s'il est périmé (`RoutesMapView._renewToken`),
sans minuterie. Test : `routes_map_token_test.dart`. Vu sur le simulateur iOS, carte ouverte dix-sept minutes puis glissée et zoomée :
les tracés arrivent, aucun refus au journal du backend, contre une trentaine avant le correctif. **À ne pas défaire.**
