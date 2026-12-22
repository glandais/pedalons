---
id: MOB-20
title: "Performance"
status: open
group: "Recette sur une application qui tourne"
kind: code
priority: P2
e2e: none
verified: 2026-12-22
size: "M"
---

## Reste à faire

`MOB-20` **Performance** — la cible, plus de 55 images/s sur une liste de 200 éléments, n'est pas tenue. Mesuré le 2026-12-19 sur le
Pixel 6a (60 Hz, Android 17, thème sombre, build `--profile`, pile e2e) : douze balayages, `dumpsys SurfaceFlinger --timestats`,
pauses de plus de 200 ms exclues ; « en retard » = 25 ms ou plus depuis l'image d'avant.

| Écran | Aujourd'hui | `BackdropFilter` coupé |
|---|---|---|
| Agenda d'une équipe, vignettes, 216 sorties | 49,7 images/s, 23 % en retard | 54,3 images/s, 13 à 14 % |
| Voyage à cinq étapes (carte, profil) | 49,2 images/s, 25 % | 52,4 images/s, 17 % |
| Membres (liste courte) | 55,5 images/s, 12 % | 61,8 images/s, 1 % |
| Publication (texte, sans barre épinglée sous l'en-tête) | 62,0 images/s, 0,5 % | — |

Le flou des barres épinglées (`PdlBlurSurface`, `PdlMotion.blurToolbar`) coûte donc 3 à 6 images/s, et ne suffit pas à expliquer
l'agenda ni le voyage. Ces chiffres datent d'**avant** les corrections ci-dessous, dont l'effet en images/s n'est pas mesuré. À faire :

- **remesurer** sur le Pixel, avec le protocole ci-dessous. iOS n'a pas été mesuré (le simulateur ne dit rien des images/s) ;
- **décider du flou** (note ci-dessous) ;
- ensuite seulement, si la cible n'est pas tenue, les pistes : la page d'une sortie, qui a la même structure que le voyage (`sectionSliver`
  y est réutilisable) ; le `ShaderMask` des rangées de pastilles, posé même quand la rangée ne déborde pas ; la ligne « À venir » et
  le contrôle de vue de l'agenda, repeints tant qu'ils sont à l'écran.

### Le flou : à décider

| Choix | Effet | À savoir |
|---|---|---|
| A. Garder | Aspect actuel | 3 à 6 images/s de coût, mesuré le 2026-12-19 |
| B. Surface opaque | Le contenu ne transparaît plus | `blurToolbar = 0` ne suffit pas : `PdlBlurSurface` doit aussi sauter le `BackdropFilter` |
| C. Un seul flou partagé (`BackdropGroup`) | Identique selon la documentation du SDK, si les barres ne se chevauchent pas | Gain et bords à vérifier sur le Pixel |

Recommandation : mesurer C, puis B si la cible n'est pas tenue. Les barres sont voilées à 95 %, les onglets à 90 % : le flou ne joue que
sur le reste. Les boutons de la carte du voyage sont floutés aussi (σ 6) et défilent avec la page.

### Protocole de remesure

1. Comparer l'avant et l'après des corrections, le même soir, sur le même Pixel. Avant : le parent du commit « perf(mobile): ne plus
   repeindre un voyage ni les barres à chaque image (MOB-20) » ; après : ce commit. Si la PR a été fusionnée en un seul commit, celui-ci
   et son parent. Dans les deux cas : 60 Hz, thème sombre, luminosité fixe, batterie chargée, téléphone froid. Les valeurs du 2026-12-19 ne servent que de
   repère : leurs gestes exacts n'ont pas été notés.
2. Vérifier que l'app du Play Store n'est pas installée (`adb shell pm list packages fr.pedalons.mobile`), ou accepter de la remplacer.
3. Pile e2e (`scripts/e2e.sh up`) avec une équipe d'au moins 200 sorties à vignette et un voyage à cinq étapes, **avec** des commentaires
   puis sans ; `adb reverse tcp:$HTTP_PORT tcp:$HTTP_PORT`, port lu dans `.env.e2e`.
4. Le build `--profile` n'a pas le droit au `http` : le temps de la mesure, copier `android/app/src/debug/res` dans `src/profile` et
   l'attribut `networkSecurityConfig` du manifeste de debug dans celui de profile. Ne pas commiter.
5. Depuis `mobile/`, sous bash : `E2E_PLATFORM=android PATROL_DEVICE=<série>`, `source tool/e2e_env.sh`, puis
   `flutter run --profile -d "$E2E_DEVICE" $E2E_DART_DEFINES`.
6. **Avant tout, trouver le fil en retard** : DevTools, onglet Performance, un balayage par écran ; noter les temps UI et raster. Raster
   en retard : aller au flou. UI en retard : les corrections ci-dessous comptent.
7. Par écran : un passage à blanc pour charger les images, retour en haut, `adb shell dumpsys SurfaceFlinger --timestats -clear -enable`,
   douze `adb shell input swipe 540 1700 540 700 300` séparés d'une seconde, puis `… --timestats -dump` et `… --timestats -disable`.
   Écrire les coordonnées et la durée réellement employées avec le résultat (celles-ci supposent un écran de 1080 × 2400). Si la page
   finit avant les douze, alterner vers le bas et vers le haut, de même pour les deux commits.
8. Exclure les pauses de plus de 200 ms ; « en retard » = 25 ms ou plus. Trois séries par commit, en alternant ; donner la médiane et
   l'écart.
9. Remettre `src/profile` en état et retirer les redirections (`adb reverse --remove-all`).

## Livré

Le 2026-12-22, du travail de peinture et de reconstruction en moins sur ces deux écrans. **Aucun gain en images/s n'est mesuré ni
annoncé** : une frontière de peinture allège le fil UI, et peut ne rien changer si c'est le fil raster qui est en retard.

Textes déjà à l'écran et repeints, sur dix images (dix pas de défilement de 20 points, sauf mention) :

| Situation | Avant | Après |
|---|---|---|
| Voyage à cinq étapes, « Tous », depuis 300 / 900 / 2 000 points | 210 / 220 / 680 | 0 |
| Le même, vue d'une étape, depuis 300 / 900 points | 256 / 350 | 0 |
| Le même au repos, fil de commentaires vide hors de l'écran | 40, et 10 reconstructions | 0 et 0 |
| Agenda, cartes déjà à l'écran | 0 | 0 |
| Agenda, en-tête d'équipe rétracté | 40 | 0 |
| Agenda, barres floutées (sections, recherche, période) | 70 | 0 |
| Carte dont le bandeau charge, photo ou tracé, dix images d'animation | 20 | 0 |
| Carte dont la vignette carrée charge | 10 | 0 |

- `sectionSliver` et `stableSectionSliver` (`core/widgets/stable_section_sliver.dart`) isolent chaque section du voyage ; la frontière de
  « Parcours » est inconditionnelle, sinon la carte native serait recréée au changement de vue.
- Une frontière sous le flou de `PdlPinnedToolbar`, une autour de `TeamHeader` dans son sliver.
- `PdlSkeleton` et l'icône de `AnimatedEmptyState` se **peignent** sans se reconstruire. Leur `AnimatedBuilder` salissait à chaque image le
  `LayoutBuilder` au-dessus, dont celui qui entoure le corps d'un `Scaffold` en `extendBody` : la page entière se remettait en place,
  même pour une icône hors de l'écran. Ne pas y remettre d'`AnimatedBuilder`.
- La frontière d'une image est autour de son squelette seul : autour du média, elle décalait d'un niveau des pixels d'images chargées.
- `_CardShell` ne pose plus de découpe de rayon nul sur le bandeau.

Écarté : `Clip.none` sur `StageCard` et la ligne d'agenda (les coins changeaient, jusqu'à 13 niveaux sur 255) ; réduire les vignettes (768 px reçus pour
environ 995 affichés) ; les ombres (les cartes n'en ont pas) ; une frontière par carte d'agenda (`SliverList` la pose déjà).

Rendu comparé avant et après sur 152 captures de `flutter test`, clair et sombre : identiques, sauf six du voyage où 8 à 10 pixels
d'avatars bougent d'un niveau sur 255 (arrondi d'un calque à position fractionnaire). Ni la carte native ni le moteur du téléphone n'y sont.
Tests : `trip_scroll_repaint_test.dart`, `agenda_scroll_repaint_test.dart`, `pdl_card_media_repaint_test.dart`, compteur dans
`test/support/frame_counter.dart` ; captures par `trip_page_capture_test.dart` (`TRIP_CAPTURE_DIR`).
