---
id: NOTIF-33
title: "Écrire aux personnes inscrites à une sortie, ou à un seul groupe"
status: done
size: "M"
group: "Évaluation du site par un regard d'organisation de sorties (23 décembre 2026)"
done: 2026-12-24
---

## Livré

`NOTIF-33` **Écrire aux personnes inscrites à une sortie, ou à un seul groupe** (API 22.13.0, sans migration) — qui peut modifier une sortie publiée écrit un message de 280 caractères aux personnes inscrites, à toutes ou à un seul groupe, depuis le menu de la sortie, sur le site et dans l'app
(décidé par le propriétaire le 2026-12-24 ; la case « Prévenir » à la modification est écartée). Il arrive en boîte de réception et en push, jamais par e-mail, ni en récapitulatif, ni dans la messagerie de l'équipe.

Décisions à ne pas défaire :

- le message est un `RIDE_UPDATED` dont le seul changement est `MESSAGE`, le texte dans `excerpt`. Un nouveau `NotificationType` aurait cassé la boîte de réception de la version en service ; un changement inconnu, lui, se lit sans erreur, et
  une app déjà installée montre le titre général suivi du texte ;
- il est distribué dans la transaction de l'envoi, pas par la file : l'ancien distributeur l'aurait perdu sans rien dire ;
- deux messages ne se replient jamais l'un dans l'autre ;
- seules les personnes dont le groupe n'est pas parti le reçoivent (`API-343`) ; une sortie en brouillon, annulée ou supprimée répond `RIDE_MESSAGE_CLOSED` ;
- 5 messages par jour et par sortie, 20 par personne (`pedalons.rides.messages.*`) ;
- le nombre annoncé compte aussi qui a bloqué l'auteur du message, pour ne pas révéler un blocage ;
- un message se signale comme un signalement de membre qui cite la notification ; effacer un compte efface les messages qu'il a envoyés ; l'envoi est fermé aux applications tierces.

Limites : le push se règle avec « Sortie modifiée ou message », sans réglage propre ; un second signalement de la même personne par la même personne se perd (`MOD-7`) ; si la connexion tombe après l'envoi, réessayer envoie deux fois ;
pendant un déploiement, un push peut partir sans le texte, que la boîte de réception garde.

Tests : `RideMessageResourceTest`, `NotificationTextsTest`, `RideMessageModal.test.tsx`, `NotificationListPage.test.tsx`, `ride_message_test.dart`. E2e et recette : `NOTIF-35`.
