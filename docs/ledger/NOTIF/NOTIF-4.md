---
id: NOTIF-4
title: "Le canal e-mail des notifications n'a pas de test e2e"
status: done
e2e: web:green
recette: none
done: 2026-11-29
---

## Livré

`NOTIF-4` **Le canal e-mail des notifications n'a pas de test e2e** — livré le 29 novembre 2026, contrat inchangé.
Le canal reste coupé en production (`NOTIF-2`) ; la pile e2e l'active par `PEDALONS_NOTIFICATIONS_EMAIL_ENABLED=true`
dans `.env.e2e`.

- `frontend/e2e/notifications-email.e2e.ts` (support `frontend/e2e/support/notifications-email.ts`) : une sortie
  annulée, la personne inscrite reçoit l'e-mail (sujet, lien vers la sortie, lien des préférences) ; celle qui a coupé
  l'e-mail de ce type n'en reçoit pas, ce qu'on ne conclut qu'après l'arrivée de son e-mail « Groupe retiré »
  (`RIDE_GROUP_REMOVED`, livré à un cycle plus tardif), qui prouve aussi que la coupure ne vaut que pour un type ; un
  membre non inscrit n'a ni notification ni e-mail. Un contrôle de mutation (préférence non coupée) fait échouer le
  test.
- **À ne pas défaire** : `waitForNewMail` (`frontend/e2e/support/mailpit.ts`) ignore les e-mails de notification,
  reconnus au lien `/profile/notifications` de leur pied ; on en attend un exprès avec `notification: true` (et
  `subject`). Sans ce filtre, une attente d'OTP ou de lien attraperait une notification maintenant que la pile envoie.
- Non couverts : le digest quotidien (dépend de l'heure, pas d'horloge pilotable) et `RIDE_UPDATED`, retardé de 300 s
  (`pedalons.notifications.update-delay-seconds`) ; les autres types passent par le même chemin que `RIDE_CANCELLED`.
- Vert le 29 novembre 2026, desktop et mobile, avec la suite e2e entière lancée canal actif.
