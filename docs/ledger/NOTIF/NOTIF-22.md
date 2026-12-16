---
id: NOTIF-22
title: "L'annonce d'une sortie dans le canal d'équipe ne nomme pas ses groupes, celle d'un voyage pas sa fin"
status: open
size: "M"
kind: recette
priority: P2
e2e: none
recette: prod:todo
verified: 2026-12-16
---

## Reste à faire

`NOTIF-22` **L'annonce d'une sortie dans le canal d'équipe ne nomme pas ses groupes, celle d'un voyage pas sa fin** —
comparaison du 16 décembre 2026 entre le canal d'annonces de N-Peloton, nourri par biketeam
(`MattermostService.consumeRidePublished`), et le canal de recette nourri par Pédalons :

```
N-Peloton #685
RDV 16 décembre 2026
Chill Route Court🍄, Chill Route Long🍓, Chill Route Moyen, Gravel Chill🍇, …, G1🌶️, G2🍑, G3🥕
Toutes les infos : https://www.n-peloton.fr/rides/N-Peloton_685
```

Pour une équipe dont le jour et l'heure ne varient guère, **la liste des groupes est l'information
du message** : chacun y repère le sien. Pédalons ne l'envoie pas — l'événement figé par la
répartition (`NotificationEventEntry`) n'a pas les groupes, `NotificationRecipientResolver` ne les
lit pas pour `RIDE_PUBLISHED`. De même, biketeam écrivait « Du samedi 4 juillet au dimanche
12 juillet » pour un voyage, Pédalons seulement le départ.

À faire : figer sur l'événement, à la répartition, les noms des groupes de la sortie (dans leur
ordre) et la date de fin d'un voyage — une colonne nullable de `notification_events`, sans
rattrapage, lisible par la version précédente pendant un déploiement progressif — et les écrire
dans l'annonce du webhook (une ligne de groupes séparés par des virgules ; « du … au … » pour un
voyage). Les emojis des noms de groupes passent tels quels ; vérifier que `mattermostEscape` et
`slackEscape` ne les abîment pas, et la longueur Discord (`DISCORD_MAX`). L'e-mail et le push
peuvent rester sans. À livrer avec `NOTIF-21`, qui réécrit les mêmes messages.

## Codé le 16 décembre 2026 (branche `feat/webhook-annonces`)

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
la fin d'un voyage et l'ordre des groupes figés à la répartition. Reste : la recette en production
(`NOTIF-1`).
