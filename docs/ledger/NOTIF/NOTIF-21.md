---
id: NOTIF-21
title: "Le webhook d'équipe parle au canal avec les phrases de l'e-mail d'une personne inscrite"
status: open
size: "S"
kind: recette
priority: P2
e2e: none
recette: prod:todo
verified: 2026-12-16
---

## Reste à faire

`NOTIF-21` **Le webhook d'équipe parle au canal avec les phrases de l'e-mail d'une personne inscrite** —
`TeamWebhookMessages.forEvent` appelle le même `NotificationTexts.render` que l'e-mail et le push :
seul le message de test a ses propres textes (`webhook.test.*`). Un canal d'équipe, lu par tout le
monde, reçoit donc des phrases écrites pour une personne inscrite à la sortie. Vu en production le
16 décembre 2026 dans le canal de recette Mattermost (recette `NOTIF-1`) :

- `RIDE_CANCELLED.body` / `TRIP_CANCELLED.body` : « La sortie du dim. 20 déc. · 08:00, **à laquelle
  vous participiez**, est annulée. » (anglais : « which you had joined ») — faux pour les membres du
  canal qui n'étaient pas inscrits, c'est-à-dire presque tout le monde (333 membres dans le canal
  d'annonces de N-Peloton).
- `RIDE_UPDATED.body` : « Cette sortie, **à laquelle vous participez**, a changé : … » (« which you
  are registered for »).
- `RIDE_PUBLISHED.body` / `TRIP_PUBLISHED.body` : « Nouvelle sortie publiée par **{actor}** » où
  `{actor}` retombe sur le nom de l'équipe, puisqu'une publication parle au nom de l'équipe
  (`NotificationDispatchService`, commit `0ab444d60`, à ne pas défaire) : le canal de l'équipe lit
  « publiée par Recette - tests autorisées (équipe privée) », un nom long et redondant à chaque
  annonce. `POST_PUBLISHED.body` a le même défaut (« Recette… a publié « Test ». »).
- La date de départ est écrite deux fois, dans le titre (`{when} : {subject}`) et dans le texte
  (« départ le {date} »).

À faire : des clés propres au webhook, lues en priorité quand elles existent (par exemple
`RIDE_CANCELLED.webhook.body=La sortie du {date} est annulée.`,
`RIDE_UPDATED.webhook.body=Cette sortie a changé : {changes}.`, une annonce sans auteur et sans date
en double), en français et en anglais, épicènes. Les clauses `change.*` ne disent pas « vous » et
restent communes. Un test unitaire par type relayé dans `NotificationPhase5UnitTest` (aucun ne couvre
aujourd'hui le texte webhook d'une annulation ou d'une modification), puis un coup d'œil au canal
de recette.

## Codé le 16 décembre 2026 (branche `feat/webhook-annonces`)

`NotificationTexts.renderForWebhook` lit `<TYPE>.webhook.*` avant les clés communes (ordre :
webhook + `.noEnd`, webhook + `.ABROAD`, webhook + variante `.DATE_TIME`, webhook, puis les clés
communes) ; l'e-mail, le push et la boîte ne changent pas. Textes fr/en sans « vous » ni auteur :
« Nouvelle sortie publiée. », « Nouveau voyage publié, jusqu'au {end}. », « « {subject} » vient
d'être publié. », « La sortie du {date} est annulée. », « Le voyage du {date} est annulé. »,
« Cette sortie a changé : {changes}. ». La date ne figure plus qu'au titre ; la zone, que le titre
ne nomme jamais, revient dans le texte (`.ABROAD`, « (heure de Tokyo) ») quand l'écart avec l'équipe
le demande. Décision : une publication reste annoncée sans auteur (`0ab444d60`). Tests verts le 16 décembre 2026 (les trois classes, 83 tests) :
  `NotificationPhase5UnitTest.webhook_*`, `NotificationPhase5Test.webhook_relaysAnnouncements_inTheFormatOfItsUrl`
et `webhook_writesTheRideInItsZone_namedWhenNotTheTeams` mis à jour, `NotificationTextsTest` (parité
des bundles). Reste : la recette en production dans le canal Mattermost (`NOTIF-1`).
