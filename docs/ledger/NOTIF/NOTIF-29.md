---
id: NOTIF-29
title: "Un signalement fusionné dans un signalement déjà classé prévient la modération"
status: done
done: 2026-12-22
e2e: none
recette: none
---

## Livré

`NOTIF-29` **Un signalement fusionné dans un signalement déjà classé prévient la modération** (2026-12-22, contrat inchangé). `NotificationRecipientResolver.resolveReport` ne lisait que le premier signalement de l'événement : classé avant l'envoi, il faisait ignorer aussi celui qui s'y était fusionné. Il part désormais du plus ancien signalement encore ouvert sur ce contenu dans cette équipe (`ContentReportRepository.findFirstOpen`), et n'ignore l'événement que s'il n'en reste aucun. Test : `ModerationNotificationTest.aReportFiledAfterTheFirstWasDismissed_beforeTheFanOut_isTold`.
