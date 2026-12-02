---
id: NOTIF-15
title: "Une notification datée reste non lue après le rendez-vous"
status: done
size: "M"
group: "Notifications datées : expiration"
e2e: web:green
done: 2026-12-01
---

## Livré

Backend livré le 2026-12-01, contrat `16.22.0` :

- Colonne `notifications.expires_at` (V104, nullable, sans défaut ni rattrapage), remplie à la
  diffusion par `NotificationDispatchService.fanOut` avec `NotificationType.expiresAt` appliquée à
  `effectiveSubjectDateTime()` (le départ du groupe de la personne). Index
  `(recipient_id, expires_at)` pour le compteur, et `(type, expires_at) where expires_at is not
  null` (V105) pour la purge des rappels.
- « Non lu » vaut `readAt is null and (expiresAt is null or expiresAt > now)` dans
  `NotificationRepository.page(unreadOnly)`, `count` et le compteur, avec un seul `now` par page.
  Rien n'écrit `readAt`, qui garde son sens « vue par la personne ».
- `NotificationDto.expired`, booléen requis calculé par le serveur, et `read` vaut vrai pour une
  notification expirée : les versions de l'app déjà publiées cessent d'afficher la pastille dès que
  le compteur cesse de la compter. `NOTIF-17` lit `expired` pour atténuer l'élément, sans recalculer
  l'échéance avec l'horloge du client.
- `NotificationDeliveryService.load` abandonne (`SKIPPED`) toute livraison passée son rendez-vous,
  quel que soit le canal, et le digest saute ses éléments expirés (rien n'est envoyé s'ils le sont
  tous). Le test se calcule du type et de la date, pas de la colonne : il couvre aussi les lignes
  antérieures à V104.
- `NotificationRetentionService.purgeExpiredReminders`, appelée par le ménage de 04:15, supprime
  les `RIDE_REMINDER` dont le rendez-vous est passé depuis plus de 24 h, avec leurs livraisons, en
  tranches de 500. L'événement reste jusqu'à la purge des 90 jours (il porte la clé de
  dédoublonnage).
- Tests : `NotificationExpiryTest`,
  `NotificationResourceTest#expiredNotification_isNoLongerUnread_butKeepsItsReadAtNull` (verts sur
  optiplex le 2026-12-01 avec toute la famille `Notification*Test`, 106 tests), et l'e2e web
  `flow-notifications.e2e.ts` « a ride announcement stops being unread once the ride has started,
  opened or not » (vert en desktop et mobile le 2026-12-01) : une sortie publiée pour partir
  100 s plus tard, son annonce comptée puis, le départ passé, absente du compteur, de « Non lues »
  et rendue `read: true, expired: true` sans que personne l'ait ouverte. Le backend n'offre aucun
  moyen d'antidater une notification ni n'annonce une sortie déjà partie : le test attend un vrai
  départ, d'où son budget de 240 s.

Décisions à ne pas défaire : l'échéance est figée à la diffusion, comme `subjectDateTime`. Une
sortie repoussée fait expirer trop tôt son ancienne `RIDE_PUBLISHED`, ce qui est acceptable puisque
`RIDE_UPDATED` porte la nouvelle date ; relire la date vivante de la sortie coûterait une jointure
par page. Les lignes à `expires_at` null (antérieures à V104 ou écrites par la version précédente
pendant un déploiement) n'expirent jamais.
