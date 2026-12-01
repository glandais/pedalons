---
id: BILL-11
title: "Recette des limites de l'offre gratuite"
status: done
size: "S"
e2e: web:green
recette: browser:done android:done
done: 2026-12-01
---

## Livré

Recette des limites de l'offre gratuite (`BILL-10`). Les e2e Playwright écrits avec `BILL-10`
sont passés le 12 novembre 2026 sur la pile e2e, après un défaut corrigé (`BILL-12`) et des
tests mis au pas d'une équipe née avec le planificateur ouvert (`flow-routes`, et l'équipe de la
suite du planificateur débloquée dans `e2e/support/domains.ts`, dont l'unique compte épuisait le
quota personnel). Plan :
[`plans/archive/2026-11-11-limites-offre-gratuite.md`](../../plans/archive/2026-11-11-limites-offre-gratuite.md).

**Vu le 29 novembre 2026** (pile e2e, Chrome de bureau) : le formulaire des paramètres d'équipe
montrait à l'administration plateforme « Paramètres plateforme › Offre » (Essentielle /
Illimitée) et sa note. Une équipe publique ouverte aux demandes, « Équipe Pleine », amenée à 25
membres par les helpers de `e2e/support/free-tier.ts` : vue par `hors-equipe@recette.test`,
« Rejoindre » était remplacé par « Équipe complète : 25 membres, la limite de l'offre
Essentielle. Pour aller au-delà, une personne qui administre l'équipe peut nous contacter. »

**Côté app, le même jour** (Pixel 6a, app debug 1.3.0 build 116, pile e2e, `hors-equipe@`) :
sur « Équipe Pleine », pas de « Rejoindre » mais « Équipe complète, offre Essentielle. Demandez à
une personne qui administre l'équipe. » et « 25 membres ». Le défaut de mise en page relevé là
(message coincé dans la barre du haut, formulation différente du site) est suivi à part : `MOB-211`.

**Recette de bureau close le 1ᵉʳ décembre 2026** : le passage d'Illimitée à Essentielle
enregistré depuis le formulaire et la modale du quota personnel des outils GPX, restés à voir le
29 novembre.
