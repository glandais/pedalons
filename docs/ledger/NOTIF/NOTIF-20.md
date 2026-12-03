---
id: NOTIF-20
title: "La notification d'arrivée d'un parcours dit « votre groupe » à des personnes dont le groupe n'a rien reçu"
status: open
size: "S"
kind: code
priority: P2
e2e: none
verified: 2026-12-03
---

## Reste à faire

`NOTIF-20` **La notification d'arrivée d'un parcours dit « votre groupe » à des personnes dont le groupe n'a rien reçu** — à corriger avant d'allumer `API-247` (`pedalons.notifications.route-change.enabled`). Dans `NotificationRecipientResolver.resolveUpdate`, la liste des changements est commune à tous les destinataires : si le groupe B change d'heure pendant que le groupe A reçoit son premier parcours, l'événement porte `[DATE_TIME, ROUTE]` pour A et B, et le courriel comme le push disent à B « le parcours de votre groupe est disponible » (`texts_fr.properties`, `change.ROUTE`, et son pendant anglais). Même chose avec un changement de lieu, qui touche toutes les personnes inscrites.

`NotificationPhase5Test.routeArrived_withATimeChange_isOneNotification_withBothChanges` fige ce comportement. `WEB-253` n'acte la clause neutre (« Un parcours est disponible ») que pour le site ; l'application n'affiche « parcours » que si `ROUTE` est seul, donc aux bons destinataires.

À faire : un texte neutre côté backend, ou des changements calculés par destinataire.


Source : revue en lecture seule du 3 décembre 2026 (sous-agents, rien d'exécuté). Chemin lu de bout en bout par une relecture ; sans effet tant que l'interrupteur est éteint.
