---
id: BILL-11
title: "Recette des limites de l'offre gratuite"
status: open
size: "S"
kind: recette
priority: P1
e2e: web:green
recette: browser:todo android:done
verified: 2026-11-29
---

## Reste à faire

`BILL-11` **Recette des limites de l'offre gratuite (S)** — les e2e Playwright écrits avec
`BILL-10` sont passés le 12 novembre 2026 sur la pile e2e, après un défaut corrigé (`BILL-12`)
et des tests mis au pas d'une équipe née avec le planificateur ouvert (`flow-routes`, et
l'équipe de la suite du planificateur débloquée dans `e2e/support/domains.ts`, dont l'unique
compte épuisait le quota personnel). Reste une recette manuelle sur la pile locale : passer une équipe en Gratuit depuis le formulaire, refus du 26ᵉ membre (web et
mobile), modale du quota personnel dans les outils GPX. Plan :
[`plans/archive/2026-11-11-limites-offre-gratuite.md`](../../plans/archive/2026-11-11-limites-offre-gratuite.md).

**Vu le 29 novembre 2026** (pile e2e, Chrome de bureau) : le formulaire des paramètres d'équipe montre à
l'administration plateforme « Paramètres plateforme › Offre » (Essentielle / Illimitée) et sa note. Une équipe
publique ouverte aux demandes, « Équipe Pleine », amenée à 25 membres par les helpers de
`e2e/support/free-tier.ts` : vue par `hors-equipe@recette.test`, « Rejoindre » est remplacé par « Équipe complète :
25 membres, la limite de l'offre Essentielle. Pour aller au-delà, une personne qui administre l'équipe peut nous
contacter. » Pas vu : le passage d'Illimitée à Essentielle enregistré depuis le formulaire, la modale du quota
personnel des outils GPX (le planificateur des outils est fermé sur le domaine de la pile).

**Côté app, le même jour** (Pixel 6a, app debug 1.3.0 build 116, pile e2e, `hors-equipe@`) : sur « Équipe Pleine », pas
de « Rejoindre » mais « Équipe complète, offre Essentielle. Demandez à une personne qui administre l'équipe. » et
« 25 membres ». Défaut de mise en page : ce message est coincé dans la barre du haut, sur trois lignes en petit gris,
et sa formulation diffère de celle du site.
