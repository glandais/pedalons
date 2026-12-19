---
id: NOTIF-26
title: "Deux points à la fin d'une phrase qui se termine par une date abrégée (« 31 déc.. »)"
status: done
size: "XS"
done: 2026-12-19
e2e: none
---

## Livré

`NOTIF-26` **Deux points à la fin d'une phrase qui se termine par une date abrégée (« 31 déc.. »)** (2026-12-19) — trouvé en recette :
l'annonce d'un voyage dans le canal d'équipe finissait par « jusqu'au jeu. 31 déc.. », et le site disait « parcours de Rapide,
dim. 27 déc.. » en choisissant un parcours dans le programme de sorties. `NotificationTexts.fill` laisse tomber le point de
l'abréviation quand la phrase en met un juste après une date ; le message du site n'a plus de point final. Test :
`NotificationPhase5UnitTest.webhook_newTrip_saysItsEnd_withYearWhenNotThisOne`.
