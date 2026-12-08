---
id: MOB-86
title: "Points de parcours : recette sur appareil"
status: done
group: "Cartes : maplibre 0.4, contrôles, météo et points de parcours"
e2e: none
recette: android:done ios:done
done: 2026-12-08
---

## Livré

`MOB-86` **Points de parcours : recette sur appareil** (8 décembre 2026, Pixel 6a et simulateur iPhone 17 Pro Max) — pictogrammes et
expressions en `layout`, point touché et sa feuille, point choisi dans la liste centré sur la carte (iOS), nom lisible sur satellite
en sombre, bande haute du profil sur écran étroit (750 × 1334 émulé).

Corrigé : **avec 500 points, la carte restait sur la France plus de 50 s**, le temps de dessiner une image par nom. Les noms se
posent désormais après coup, par lots de 24, et leur couche vient en dernier, sous le réticule (`_addWaypointLabels`) : la carte est
cadrée en moins de 3 s (app de debug, Pixel 6a). Test : `pdl_map_controller_test.dart`, « la carte est prête sans attendre les noms ».

À ne pas défaire : ni le cadrage ni les pictogrammes n'attendent les noms ; une nouvelle pose arrête celle qui est en vol.
