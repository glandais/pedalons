---
id: NOTIF-31
title: "Remplacer le parcours déjà choisi d'un groupe ne prévient personne"
status: open
size: "S"
group: "Évaluation du site par un regard de cycliste (23 décembre 2026)"
kind: decision
priority: P1
verified: 2026-12-23
---

## Reste à faire

`NOTIF-31` **Remplacer le parcours déjà choisi d'un groupe ne prévient personne** — une personne inscrite qui a déjà téléchargé le GPX part avec l'ancienne trace. `RideService.updateRide` ne publie `RIDE_UPDATED` que pour la date, le lieu de
départ, l'heure d'un groupe, ou un parcours qui **arrive** dans un groupe qui n'en avait pas (`routeArrived`, `NotificationChange.ROUTE`, `WEB-253`,
`API-247`). La page d'aide « Modifier ou annuler une sortie » le dit : un parcours déjà choisi, « Personne ».

Signalé le 2026-12-23, relu dans le code le même jour.

**À trancher** :

1. prévenir les personnes du groupe dont le parcours est remplacé par un autre (recommandé) : `RideUpdated` porterait le parcours de chaque groupe avant le
   changement, comme il porte les heures (`previousGroupStarts`) ; comparé après les 5 minutes de fusion, un aller-retour ne prévient personne ;
2. prévenir aussi quand la trace du même parcours est retouchée, ce qui touche toutes les sorties à venir qui l'utilisent ; à part, plus bruyant ;
3. garder la règle.

Pour 1 : le texte de `ROUTE` dit aujourd'hui « disponible », il en faut un autre pour « a changé » ; une nouvelle valeur d'énumération doit être lue par la version en
service avant d'être écrite (le détour d'`API-247`) ; la page d'aide est à reprendre en deux langues. Vitesse, texte et lieu d'arrivée, signalés avec, restent
hors de cette entrée.
