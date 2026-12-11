---
id: MOB-5
title: "Exploration de parcours (21)"
status: open
group: "Recette sur une application qui tourne"
kind: recette
priority: P2
e2e: none
recette: android:todo ios:todo
verified: 2026-12-11
---

## Reste à faire

`MOB-5` **Exploration de parcours (21)** — vue liste et vue carte, en prod sur `n-peloton`
(2 696 parcours). Le mobile rend désormais les
vraies tuiles `.mvt`, comme le web (jeton signé, API 2.3.0) : vérifier qu'au-delà de quelques
centaines de tracés la carte les montre **tous**, sans plafond ni pilule de troncature, et
qu'aucune requête ne part au tap sur un tracé. À faire **en build release au moins une fois** :
`featuresAtPoint` a un antécédent de `ClassNotFoundException` Android corrigé en maplibre
0.3.5, que le mode debug ne montre pas. Vérifier aussi le renouvellement du jeton : laisser la
carte ouverte au-delà de la durée de vie, les tuiles doivent continuer d'arriver et les
marqueurs rester **au-dessus** de la masse. Bascule automatique en compact au-delà de 200
résultats.

**Recette Android du 11 décembre 2026** (Pixel 6a, app **debug** contre la pile e2e d'optiplex) sur 2 696 parcours fictifs créés
en base dans l'équipe « Grand Peloton » (à la place de `n-peloton` en prod) : la liste annonce « 2 696 parcours » ; la carte
les dessine tous, sans plafond ni pilule de troncature ; toucher un tracé ouvre sa fiche sans requête (nom, distance et
dénivelé viennent des propriétés de la tuile) ; carte laissée ouverte 18 minutes (le jeton dure 15 min), puis zoomée à 5 km et
déplacée : les nouvelles tuiles arrivent. **Restent** : un build **release** (`featuresAtPoint`), les marqueurs au-dessus de la
masse (aucun vu à ce zoom), la bascule en compact au-delà de 200 résultats, et tout iOS (le simulateur ne se laissait piloter ni
par `axe` ni par Xcode ce jour-là).
