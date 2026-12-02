---
id: NOTIF-17
title: "Les clients ne distinguent pas une notification expirée"
status: open
size: "S"
group: "Notifications datées : expiration"
kind: tests
priority: P1
e2e: web:green mobile:todo
verified: 2026-12-01
---

## Livré

Web et mobile livrés le 2026-12-01, sur le contrat `16.22.0` de `NOTIF-15` (inchangé) :

- Les deux clients lisent `NotificationDto.expired`, calculé par le serveur, et ne recalculent
  jamais l'échéance avec leur horloge. « Non lue » vaut `!read && !expired` : web `isUnread` dans
  `frontend/src/components/notification/notificationDisplay.ts`, mobile `NotificationDto.isUnread`
  dans `mobile/lib/features/notifications/presentation/notification_display.dart`. Le serveur
  envoie déjà `read: true` pour une expirée ; les clients vérifient `expired` aussi pour ne pas
  dépendre de ce seul détail.
- Un élément expiré n'a ni pastille ni titre en gras et il est atténué (web `opacity 0.6` et
  `data-expired="true"` dans `NotificationItem.tsx`, mobile `Opacity(0.55)` comme les sorties
  passées de l'agenda, dans `notification_tile.dart`). Son texte ne change pas.
- L'ouvrir n'envoie aucune demande de lecture (web `NotificationBell.tsx` et
  `NotificationListPage.tsx`, mobile `notifications_provider.dart` `markRead`) ; « Tout marquer
  lu » n'apparaît sur mobile que s'il reste une non lue.
- La cloche et le filtre « Non lues » restent ceux du serveur (`unread-count`, `unreadOnly`) :
  aucun client ne filtre la liste lui-même.
- Tests : Vitest `NotificationItem.test.tsx` (pastille, atténuation, texte, table `isUnread`),
  widget `notifications_page_test.dart` groupe « une notification expirée (NOTIF-17) », et l'e2e
  web de `NOTIF-15` dans `flow-notifications.e2e.ts`, vert en desktop et mobile le 2026-12-01.

Décision à ne pas défaire : l'expiration se lit du serveur, jamais de l'horloge de l'appareil.

## Reste à faire

Un test Patrol : une notification expirée apparaît dans la boîte de réception de l'app sans
pastille (`keys.notifications.unreadDot`), atténuée, et absente sous « Non lues ». Comme l'e2e web,
il ne peut qu'attendre le départ réel d'une sortie publiée peu avant.
