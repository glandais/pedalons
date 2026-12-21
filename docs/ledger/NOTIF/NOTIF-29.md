---
id: NOTIF-29
title: "Un signalement fusionné dans un signalement déjà classé ne prévient personne"
status: open
size: "S"
kind: code
priority: P3
e2e: none
verified: 2026-12-22
---

## Reste à faire

`NOTIF-29` **Un signalement fusionné dans un signalement déjà classé ne prévient personne** — les signalements d'un
même contenu se fusionnent tant que l'événement attend, mais `NotificationRecipientResolver.resolveReport` ne lit que
le premier (`reportId`). S'il est classé avant l'envoi et qu'un second signalement arrive entre-temps, l'événement est
ignoré alors que le second est ouvert : ni la modération de l'équipe ni l'administration de la plateforme n'en est
prévenue (il reste visible dans la file de modération). Il faut ignorer l'événement seulement s'il ne reste aucun
signalement ouvert sur ce contenu dans cette équipe, et partir d'un signalement encore ouvert sinon.

Constat de relecture du 22 décembre 2026 (`NOTIF-11`), lu dans le code, pas reproduit par un test.
