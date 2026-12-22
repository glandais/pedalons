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
l'agenda ni le voyage. À faire :

- décider du repli prévu, une surface opaque à la place du flou (un seul composant, aucun écran à rouvrir) ;
- chercher le reste dans la carte de sortie et la page d'un voyage (DevTools, build `--profile`) : ombres, découpes arrondies et
  vignettes redessinées à chaque image sont les premiers suspects ;
- remesurer de la même façon. Le build `--profile` n'a pas le droit au `http` : copier le temps de la mesure
  `android/app/src/debug/res` et son manifeste dans `src/profile`. iOS n'a pas été mesuré (le simulateur ne dit rien des images/s).
