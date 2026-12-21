---
id: NOTIF-27
title: "Une personne inscrite qui modifie la sortie n'est pas prévenue de la modification suivante d'une autre"
status: open
size: "S"
kind: code
priority: P3
e2e: none
verified: 2026-12-22
---

## Reste à faire

`NOTIF-27` **Une personne inscrite qui modifie la sortie n'est pas prévenue de la modification suivante d'une autre** — quand deux
personnes modifient la même sortie dans les cinq minutes de délai (`pedalons.notifications.update-delay-seconds`), la
seconde modification se fusionne dans l'événement de la première, qui garde son seul `actor_id`.
`NotificationDispatchService.recipients` écarte cette première personne : si elle participe à la sortie, elle
n'apprend jamais ce que l'autre a changé ensuite. Il faut que la fusion (`NotificationEventRepository.foldIntoUnfinished`)
sache que l'événement a plusieurs auteurs : le plus simple est d'y vider `actor_id` quand la personne diffère, au
prix d'annoncer aussi la modification à la dernière personne qui l'a faite, et de ne plus nommer d'auteur (`actorName`).

Constat de relecture du 22 décembre 2026 (`NOTIF-11`), lu dans le code, pas reproduit par un test.
