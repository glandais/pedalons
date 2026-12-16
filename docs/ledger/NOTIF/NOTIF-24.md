---
id: NOTIF-24
title: "Le JSON générique du webhook d'équipe nomme la personne qui annule ou modifie une sortie"
status: open
size: "XS"
kind: code
priority: P2
verified: 2026-12-16
---

## Reste à faire

`NOTIF-24` **Le JSON générique du webhook d'équipe nomme la personne qui annule ou modifie une sortie** —
`TeamWebhookMessages.forEvent`, format `GENERIC`, écrit `actorName` ; `NotificationDispatchService`
ne le laisse vide que pour les publications (`PUBLISHED_TYPES`). Un `RIDE_CANCELLED`, un
`TRIP_CANCELLED` ou un `RIDE_UPDATED` envoie donc le nom du membre qui a agi à une adresse
choisie par l'équipe, lue hors de Pédalons — contre la règle « aucun nom de membre vers une
personne non membre » (`API-144`), que les textes de `NOTIF-21` respectent déjà. Les formats
Slack, Discord et Mattermost ne sont pas touchés. Relevé par la conception de `NOTIF-23` le
16 décembre 2026. À faire : ne plus écrire `actorName` dans le JSON du webhook (le champ reste pour
la boîte et l'e-mail), un test dans `NotificationPhase5UnitTest`.
