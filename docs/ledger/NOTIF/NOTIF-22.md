---
id: NOTIF-22
title: "L'annonce d'une sortie dans le canal d'équipe ne nomme pas ses groupes, celle d'un voyage pas sa fin"
status: done
size: "M"
e2e: none
done: 2026-12-22
recette: prod:done
---

## Livré

`NOTIF-22` (16 décembre 2026) : pour une équipe dont le jour et l'heure ne varient guère, la liste des groupes est l'information du
message ; biketeam la donnait, avec la fin d'un voyage, Pédalons non.

Migration `V130__notification_event_webhook_details.sql` : `notification_events.group_names` (jsonb)
et `subject_end_date` (date), nullables, sans rattrapage — la version précédente les ignore, un
événement réparti avant s'annonce sans groupes ni fin. `NotificationRecipientResolver` les fige à
la répartition : noms des groupes triés par `sortOrder` (l'ordre de `RideDto`) pour
`RIDE_PUBLISHED`, dernier jour de la dernière étape non supprimée dans la zone du voyage pour
`TRIP_PUBLISHED` (nul sans étape ou si c'est le jour du départ). `TeamWebhookMessages` ajoute
« Groupes : A, B » à partir de deux groupes (Slack, Mattermost, Discord, échappement et
`DISCORD_MAX` sur le texte entier) ; le JSON générique gagne `subject.groups` et
`subject.endDate`, rien de retiré. Noms de groupes, jamais de leader. Tests verts le 16 décembre 2026 (les trois classes, 83 tests) :
  `NotificationPhase5UnitTest.webhook_newRide_*`, `webhook_newTrip_*`,
`webhook_oldEvent_hasNoGroupsNorEnd`, `webhook_genericJson_*`, et dans `NotificationPhase5Test`
la fin d'un voyage et l'ordre des groupes figés à la répartition.

**Vu dans Mattermost** : en production le 2026-12-19 (les groupes d'une sortie, la fin d'un voyage) et sur staging le 2026-12-22, avec
« G1🌶️, G2 *rapide*, Chill_long 🍓 » : l'ordre est gardé, les emojis passent, `*` et `_` restent du texte. Le double point de « jeu.
31 déc.. », vu en production le 19, a disparu en 22.5.0.
