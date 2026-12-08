---
id: NOTIF-18
title: "Une invitation acceptée ou un signalement traité reste non lu"
status: done
size: "S"
group: "Notifications datées : expiration"
e2e: web:green
done: 2026-12-08
---

## Livré

`NOTIF-18` **Une invitation réglée ou un signalement traité ne compte plus comme non lu** (2026-12-08) — sur l'échéance
de `NOTIF-15` (`notifications.expires_at`), sans changement de contrat :

- l'invitation acceptée, révoquée ou remplacée par une nouvelle fait expirer sa notification aussitôt
  (`NotificationRepository.expireInvitation`) ; une invitation sans réponse expire à sa propre date, posée à la diffusion
  (`Resolution.expiresAt`) ;
- un signalement tranché fait expirer les notifications de **toute** la modération de l'équipe et de la plateforme, pas
  seulement de qui a décidé (`expireDecidedReports`) ;
- une livraison encore en file (push, e-mail) de l'une ou l'autre est abandonnée (`NotificationDeliveryService.load`) ;
- le site relit la cloche après l'acceptation et après la décision (`lib/notificationInvalidation.ts`).

Tests : `NotificationPhase5Test` (acceptée, remplacée puis révoquée), `ModerationNotificationTest` (décidée par une autre
personne, autre signalement intact), e2e web `flow-notifications.e2e.ts` « an accepted invitation and a decided report
stop being unread, though never opened ».

À ne pas défaire : `expireDecidedReports` se déduit des signalements encore ouverts et non de la cible tranchée, parce
qu'un retrait ferme aussi les signalements des commentaires emportés ; elle s'appelle après un `flush`. `readAt` reste
vide : la personne n'a rien ouvert.
