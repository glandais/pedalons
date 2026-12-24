---
id: NOTIF-31
title: "Remplacer le parcours déjà choisi d'un groupe ne prévient personne"
status: done
size: "S"
group: "Évaluation du site par un regard de cycliste (23 décembre 2026)"
done: 2026-12-24
---

## Livré

`NOTIF-31` **Remplacer le parcours déjà choisi d'un groupe ne prévient personne** — une personne inscrite qui avait déjà le GPX partait avec l'ancienne trace. `RideUpdated.previousGroupRoutes` porte le parcours de
chaque groupe avant le changement ; un parcours remplacé par un autre donne `NotificationChange.ROUTE_CHANGED`, « Le parcours de votre groupe a changé », aux seules personnes du groupe. API `22.9.0`.

Décisions à ne pas défaire :

- une retouche de la trace du même parcours ne prévient personne (propriétaire, 2026-12-24), un parcours retiré non plus ;
- la comparaison se fait à l'envoi, après les 5 minutes de fusion : un aller-retour ne prévient personne ;
- jamais relayé à la messagerie de l'équipe, comme `ROUTE` ; le même interrupteur coupe les deux (`pedalons.notifications.route-change.enabled`) ;
- pas de détour en deux versions : la version en service lit déjà une valeur inconnue (`API-247`). Une app déjà installée affiche « Une sortie a été modifiée ».

Tests : `NotificationPhase5Test` (section « route replaced »), `NotificationEventTest`, `NotificationTextsTest`, `NotificationItem.test.tsx`, `notifications_page_test.dart`. Aide `edit-ride` à jour.
