---
id: NOTIF-30
title: "Le récapitulatif quotidien annonce encore une invitation déjà acceptée ou révoquée"
status: done
size: "XS"
e2e: none
done: 2026-12-24
---

## Livré

`NOTIF-30` **Le récapitulatif quotidien annonce encore une invitation déjà acceptée ou révoquée** — `NotificationDigestService.load` écarte une livraison dont la ligne `notifications` a expiré, comme
`NotificationDeliveryService.load` (`NOTIF-18`). Test : `NotificationExpiryTest`.
