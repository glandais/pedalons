---
id: NOTIF-28
title: "Rejoindre une sortie entre deux modifications fusionnées peut laisser une mauvaise heure sans annonce"
status: open
size: "S"
kind: code
priority: P3
e2e: none
verified: 2026-12-22
---

## Reste à faire

`NOTIF-28` **Rejoindre une sortie entre deux modifications fusionnées peut laisser une mauvaise heure sans annonce** — `RIDE_UPDATED`
compare la sortie à l'état d'avant la première modification fusionnée, le même pour tout le monde
(`NotificationRecipientResolver.resolveUpdate`). Une personne qui s'inscrit entre deux modifications a vu un état
intermédiaire. Deux cas : la sortie passe de 9 h à 10 h, quelqu'un s'inscrit, la sortie revient à 9 h : l'événement ne
voit aucun changement, est ignoré, et cette personne croit encore à 10 h. Ou bien un groupe créé pendant l'attente
gagne une inscription, puis change d'heure : il est absent de `previousGroupStarts`, donc personne n'y est prévenu.
Il faut comparer, pour qui s'est inscrit après la création de l'événement, avec l'état vu à l'inscription.

Constat de relecture du 22 décembre 2026 (`NOTIF-11`), lu dans le code, pas reproduit par un test.
