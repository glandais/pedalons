---
id: MOB-20
title: "Performance"
status: open
group: "Recette sur une application qui tourne"
kind: code
priority: P2
e2e: none
verified: 2026-12-26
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

- **remesurer** sur le Pixel, avec le mode d'emploi ci-dessous : le script et les trois variantes du flou sont prêts depuis le
  2026-12-26, **aucune mesure n'est faite**. iOS n'a pas été mesuré (le simulateur ne dit rien des images/s) ;
- **décider du flou** (règle ci-dessous), puis retirer les variantes écartées, `PDL_BLUR` et, si C n'est pas gardé, `PdlBlurGroup` ;
- ensuite seulement, si la cible n'est pas tenue, les pistes : la page d'une sortie, qui a la même structure que le voyage (`sectionSliver`
  y est réutilisable) ; le `ShaderMask` des rangées de pastilles, posé même quand la rangée ne déborde pas ; la ligne « À venir » et
  le contrôle de vue de l'agenda, repeints tant qu'ils sont à l'écran.

### Le flou : à décider

| Choix | `PDL_BLUR` | Effet | À savoir |
|---|---|---|---|
| A. Garder | `blur`, par défaut | Aspect actuel | 3 à 6 images/s de coût, mesuré le 2026-12-19 |
| B. Surface opaque | `opaque` | Le contenu ne transparaît plus | La pastille posée sur une photo, voilée à 55 %, devient pleine |
| C. Flou partagé (`BackdropGroup`) | `grouped` | Identique selon la documentation du SDK, si les barres ne se chevauchent pas | Peut être **plus lent** que A : une seule capture du fond, mais un flou sur l'union des surfaces, presque tout l'écran sur l'agenda |

Les barres sont voilées à 95 %, les onglets à 90 % : le flou ne joue que sur le reste. C a deux sortes de groupes (`PdlBlurGroup`) : σ 12
pour la coquille à onglets, σ 6 pour chaque carte. Sur un voyage, il ne joue donc que tant que la carte est à l'écran.

**Règle de décision**, sur l'agenda et le voyage, en images/s **corrigées** :

1. A tient 55 : garder A.
2. Sinon C, s'il tient 55 et si ses bords sont propres.
3. Sinon B, s'il tient 55 et si son aspect convient.
4. Sinon le flou ne suffit pas : passer aux autres pistes. L'une d'elles : la coquille n'étend pas son corps sous les onglets, dont le flou
   ne recouvre sans doute qu'un fond uni. Le retirer allégerait A sans rien changer à l'œil.

**À regarder à l'œil** pendant les séries : les bords des barres et des boutons de carte en C, la transition entre deux pages de la coquille
en C (leurs barres se superposent dans le même groupe), la pastille de retour sur photo en B.

### Mode d'emploi de la remesure

Sous `bash`, depuis `mobile/`. Tout se fait le même soir, sur le même Pixel : 60 Hz, thème sombre **fixe** (pas automatique), luminosité
fixe, batterie chargée, téléphone froid et déverrouillé.

1. **L'app du Play Store** : `adb shell pm list packages -i fr.pedalons.mobile`. Si elle vient du Play Store, elle est à désinstaller, avec
   sa session : les builds ci-dessous n'ont pas la même signature.
2. **Les données**, à créer d'avance : pile e2e (`../scripts/e2e.sh up`), une équipe d'au moins 200 sorties à vignette et un voyage à cinq
   étapes, avec des commentaires.
3. **L'environnement**, dans le terminal qui servira jusqu'au bout :

   ```bash
   export E2E_PLATFORM=android PATROL_DEVICE=<série>
   source tool/e2e_env.sh && e2e_prepare_device    # pose aussi les redirections de ports
   APK=$PWD/.dart_tool/mob20/apk && mkdir -p "$APK"
   ```
4. **Les quatre builds**. Le build de profil n'a pas le droit au `http` : le temps de la mesure, il prend la configuration de debug, **à ne
   pas commiter**. Le même `--build-number` partout, sinon Android refuse de revenir à un build plus ancien.

   ```bash
   construire() {  # nom, options
     local nom=$1; shift
     cp -R android/app/src/debug/. android/app/src/profile/
     flutter build apk --profile --target-platform android-arm64 --build-number=144 $E2E_DART_DEFINES "$@" &&
       cp build/app/outputs/flutter-apk/app-profile.apk "$APK/$nom.apk"
     git checkout -- android/app/src/profile && rm -r android/app/src/profile/res
   }
   for v in blur opaque grouped; do construire $v --dart-define=PDL_BLUR=$v; done

   # « avant » : le parent des corrections du 2026-12-22 (288056c83)
   git worktree add --detach ../../mob20-avant daf745b26
   (cd ../../mob20-avant/mobile && flutter pub get && construire avant)
   git worktree remove --force ../../mob20-avant
   ```
   `avant` et `blur` diffèrent aussi par les autres commits passés entre-temps ; pour isoler les corrections, construire de même
   `288056c83` et lui donner un nom libre.
5. **Trouver d'abord le fil en retard** : `flutter run --profile -d "$E2E_DEVICE" $E2E_DART_DEFINES` avec la même configuration `http`, puis
   DevTools, onglet Performance, un balayage par écran. Raster en retard : le flou compte. UI en retard : les corrections du 2026-12-22.
6. **Les séries**, trois par build et par écran, **en alternant les builds**. Pour chacune : installer, ouvrir l'app (la session reste),
   ouvrir l'écran, vérifier qu'il est en haut de page, puis mesurer (environ une minute, sans toucher au téléphone).

   ```bash
   adb -s "$E2E_DEVICE" install -r "$APK/blur.apk"
   dart tool/scroll_fps.dart mesurer --appareil "$E2E_DEVICE" --build blur --ecran agenda
   dart tool/scroll_fps.dart mesurer --appareil "$E2E_DEVICE" --build blur --ecran voyage
   # puis opaque, grouped, avant ; puis encore deux tours
   ```
   `--alterner` si la page finit avant les douze balayages, pour **tous** les builds de cet écran. Le script refuse de mesurer si une autre
   app est devant ou si l'app installée n'est pas la variante nommée.
7. **Le tableau** : `dart tool/scroll_fps.dart analyser`. Les séries sont dans `.dart_tool/mob20/mesures/`, relevé brut compris.
8. **Remettre en état** : `adb -s "$E2E_DEVICE" reverse --remove-all`, `git status` sans rien sous `android/`.

**Lire les chiffres.** « Relevé » sert à comparer deux builds, « corrigé » à juger la cible. SurfaceFlinger tronque les durées à la
milliseconde : 16,67 ms compte pour 16, et un écran parfait à 60 Hz se lit 62,5. C'est sans doute l'explication des 62,0 images/s du
2026-12-19, dont les chiffres ne servent que de repère : leurs gestes exacts n'ont pas été notés. Une série = passage à blanc, retour en
haut, douze balayages `540 1700 540 700 300` (sur 1080 × 2400) à une seconde d'intervalle ; pauses de plus de 200 ms exclues, « en retard »
= 25 ms ou plus.

**Le premier relevé est aussi le premier essai du format** : l'analyseur est écrit d'après la source d'Android 16, le Pixel est sous
Android 17. S'il ne le reconnaît pas, il refuse et garde le relevé brut (`…-illisible.txt`).

## Livré

Le 2026-12-26, de quoi mesurer et comparer, **sans mesure** : `tool/scroll_fps.dart` (tests dans `test/tool/`, contre un faux adb et des
relevés écrits d'après la source d'AOSP) et les trois variantes du flou (`pdl_blur_surface_test.dart`). Sans `PDL_BLUR`, l'app ne change
pas : les 56 captures de `trip_page_capture_test.dart` sont identiques à l'octet. Captures des variantes, claires et sombres, par
`pdl_blur_capture_test.dart` (`BLUR_CAPTURE_DIR`) ; celles de C sont identiques à celles de A et **ne prouvent rien**, le partage étant un
traitement du moteur du téléphone.

- Une valeur de `PDL_BLUR` inconnue arrête l'app au démarrage : un repli muet ferait mesurer A sous une autre étiquette.
- La couche se choisit sur `layerName` : SurfaceFlinger ne remplit pas `packageName`.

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
