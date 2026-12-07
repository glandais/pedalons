---
id: WEB-96
title: "La carte s'initialise au chargement et bloque le fil principal"
status: done
size: "S"
group: "Chargement et rendu"
e2e: web:green
recette: phone-web:done
done: 2026-12-07
---

## Livré

`WEB-96` **La carte d'une page de détail ne se monte qu'à l'écran** (2026-12-07, sans changement de
contrat) — audit Lighthouse mobile de la page sortie (16 octobre 2026) : MapLibre produisait les deux
plus longues tâches de la page (1,16 s et 1,11 s) avant même que la carte soit à l'écran. Fait :
`components/map/DeferredMap.tsx` réserve la place de la carte et ne monte la vue, en `React.lazy`,
que lorsqu'elle est à l'écran, sur les pages sortie (`RideOverviewMap`), groupe, étape et sortie solo
(`RouteMapPanel`), voyage (`TripOverviewMap`) et parcours (`RouteDetailView`, qui l'importait en dur).
La modale « Retoucher » de `RouteDetailPage` est passée en `React.lazy` : son import chargeait
`map-vendor` avec la page parcours, et avec toute page qui en précharge le chunk, dont la sortie.

Mesuré dans Chrome (412 × 823, processeur ralenti 4 fois, `server.js` local devant l'API de prod,
six passes
alternées avant et après, sans défiler) : temps bloquant d'environ 1 900 à 930 ms sur une sortie, de
1 900 à 800 ms sur un groupe ; `map-vendor` et `chart-vendor` n'y sont plus chargés. La page parcours
ne gagne presque rien (environ 2 000 → 1 850 ms) : sa carte est en haut du premier écran.

À ne pas défaire :
- sous `md`, il faut **la moitié** de la carte à l'écran, pas son premier pixel : sur un téléphone le
  haut de la carte d'une sortie dépasse déjà en bas du premier écran (à 635 px sur 823), et une simple
  intersection la monterait au chargement, sans aucun gain ;
- à partir de `md`, le premier pixel suffit : un portable de 1280 × 720 n'en montre qu'un tiers, et
  une place grise y passerait pour une panne ;
- la place réservée a la hauteur exacte de la vue montée (`components/route/routeMapLayout.ts`, les
  hauteurs du profil et de son échelle comprises) : rien ne bouge quand la carte arrive.

Tests : `DeferredMap.test.tsx` ; les tests d'une page qui monte sa carte appellent `stubOnScreen`
(`src/test/onScreen.ts`), les e2e `showMap` (`e2e/support/routes.ts`).

Recette du 7 décembre 2026, Chrome du Pixel 6a, pile e2e : sur les pages sortie, groupe, étape, parcours et
voyage, la place de la carte reste grise et immobile au chargement ; en défilant, la carte est montée 340 à
390 ms après que sa moitié est à l'écran, et la hauteur de la page ne change pas (1 px au plus).
