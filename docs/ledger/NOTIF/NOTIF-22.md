---
id: NOTIF-22
title: "L'annonce d'une sortie dans le canal d'équipe ne nomme pas ses groupes, celle d'un voyage pas sa fin"
status: open
size: "M"
kind: code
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
