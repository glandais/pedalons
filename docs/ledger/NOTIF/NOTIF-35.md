---
id: NOTIF-35
title: "Message aux personnes inscrites : e2e à lancer, à voir sur un téléphone"
status: done
size: "S"
e2e: web:green mobile:green
recette: phone-web:done ios:done
done: 2026-12-24
---

## Livré

Le message aux personnes inscrites (`NOTIF-33`), vérifié le 2026-12-24 sur la pile e2e :

- web : les deux cas de `flow-notifications.e2e.ts` (toute la sortie avec signalement, un seul groupe), au bureau et au téléphone ;
- app : `mobile/patrol_test/notification_ride_message_test.dart`, sur le simulateur iOS et sur un Pixel : l'organisation écrit à
  un seul groupe, qui est seul à lire le message ;
- à l'œil, en clair et en sombre : la fenêtre d'envoi, le compte rendu et le message reçu, à 390 px sur le site et dans l'app
  sur le simulateur iOS ;
- aide : la capture `notifications-settings` montre « Sortie modifiée ou message ».

Hors de portée d'une pile de recette : la notification push elle-même, sur un téléphone.
