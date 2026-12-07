---
id: NOTIF-17
title: "Les clients ne distinguent pas une notification expirée"
status: done
size: "S"
group: "Notifications datées : expiration"
e2e: web:green mobile:green
done: 2026-12-07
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
- Test Patrol `notification_expired_test.dart`, vert le 2026-12-07 sur le simulateur iOS et sur un
  Pixel 6a : l'annonce d'une sortie qui part 120 s plus tard a sa pastille et compte dans la
  cloche ; le départ passé, sans avoir été ouverte, elle reste dans la boîte sans pastille et
  atténuée, « Tout marquer lu » a disparu et « Non lues » est vide. La cloche ne suit qu'à son
  prochain sondage (`kUnreadPollInterval`, une minute) : le test l'attend jusqu'à 75 s.

Décision à ne pas défaire : l'expiration se lit du serveur, jamais de l'horloge de l'appareil.
