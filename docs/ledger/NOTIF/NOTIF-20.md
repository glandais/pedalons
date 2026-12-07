---
id: NOTIF-20
title: "La notification d'arrivée d'un parcours dit « votre groupe » à des personnes dont le groupe n'a rien reçu"
status: done
size: "S"
e2e: none
done: 2026-12-03
---

## Livré

`NOTIF-20` **La notification d'arrivée d'un parcours dit « votre groupe » à des personnes dont le groupe n'a rien reçu** — les changements sont calculés par destinataire : `NotificationRecipientResolver.resolveUpdate` donne `DATE_TIME` aux seules personnes d'un groupe qui change d'heure, `START_PLACE` à toutes les personnes prévenues, `ROUTE` aux seules personnes des groupes qui reçoivent leur premier parcours. La liste est stockée sur la notification quand elle diffère de celle de l'événement (colonne `notifications.changes`, migration `V107__notification_changes.sql`, nullable, sans rattrapage : vide veut dire « la liste de l'événement ») ; `Notification.changeList()` sert le DTO, le courriel, le push et la boîte. L'événement garde l'union, que lisent le webhook d'équipe et une version précédente pendant un déploiement progressif. `ROUTE` dépend de `pedalons.notifications.route-change.enabled`, allumé par défaut depuis `API-247`. Aucun champ du contrat n'a changé. Tests : `NotificationPhase5Test.routeArrived_withATimeChange_tellsEachRiderOnlyWhatConcernsTheirGroup` et `routeArrived_withAPlaceChange_carriesTheRouteOnlyToTheGroupThatGotIt`, suite backend complète verte le 3 décembre 2026 (5 416 tests). Décision : par destinataire, pas un texte neutre.

Source : revue en lecture seule du 3 décembre 2026 ; corrigé le même jour sur la branche `fix/revue-3-decembre`.
