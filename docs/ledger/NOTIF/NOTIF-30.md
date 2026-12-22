---
id: NOTIF-30
title: "Le récapitulatif quotidien annonce encore une invitation déjà acceptée ou révoquée"
status: open
size: "XS"
kind: code
priority: P3
e2e: none
verified: 2026-12-22
---

## Reste à faire

`NOTIF-30` **Le récapitulatif quotidien annonce encore une invitation déjà acceptée ou révoquée** (relevé le 2026-12-22, relecture du code).

`NotificationDeliveryService.load` écarte une livraison dont la notification a expiré (`delivery.getNotification().isExpired(now)`,
`NOTIF-18`) ; `NotificationDigestService.load` ne teste que `message.isExpired(now)`, toujours faux pour `TEAM_INVITATION`, dont
l'échéance est sur la ligne `notifications`. Une invitation acceptée le soir est donc encore annoncée le lendemain matin.

Il faut avoir activé l'e-mail pour les invitations et le récapitulatif ; sans effet en production tant que l'e-mail y est coupé
(`NOTIF-2`). **À faire avant de l'ouvrir** : la même condition dans le récapitulatif, avec un test. Établi par lecture du code.
