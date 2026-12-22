---
id: NOTIF-1
title: "Recette du webhook d'équipe"
status: open
kind: recette
priority: P3
e2e: mobile:green
verified: 2026-12-22
recette: prod:todo
---

## Reste à faire

`NOTIF-1` **Recette du webhook d'équipe** contre un vrai Slack, un vrai Discord et un vrai
Mattermost (bouton « Envoyer un test ») — vérifier au passage qu'un `@channel` dans un nom de
sortie ne notifie personne sur Mattermost. Peu pressant : en production, au 20 décembre 2026
(`SELECT count(*)` en lecture seule), `team_webhooks` compte 1 ligne — le webhook Mattermost de
recette ci-dessous — et `team_webhook_deliveries` 9 ; aucune équipe réelle n'en a. Au 16 novembre 2026,
les deux tables étaient vides.

Mattermost en production, 16 décembre 2026 : webhook entrant (pas de compte bot ni de jeton,
contrairement à biketeam qui postait par `/api/v4/posts`) créé sur un canal privé de recette,
branché sur l'équipe `recette-tests-autorisees-equipe-privee`. Reçus et lisibles : le message de
test, un article, une sortie, son annulation, un voyage — titre en gras, lien sous libellé. Les
liens pointent vers `https://www.pedalons.fr/teams/…/{rides,posts,trips}/…` et le site redirige
vers `/equipes/…/{sorties,articles,voyages}/…` : la bonne page s'ouvre. Le texte a montré deux
défauts, suivis à part : les phrases de l'e-mail d'une personne inscrite (`NOTIF-21`), les groupes
et la fin d'un voyage absents (`NOTIF-22`) ; le relais des commentaires qu'offrait biketeam est
`NOTIF-23`.

Mattermost est entièrement vu : en production le 2026-12-19 (date changée, annulation) et sur staging le 2026-12-22 (« le point de départ
n'est plus le même », `@channel`, `*gras*` et `_x_` dans un nom de sortie restent du texte, personne n'est notifié).

**Reste** : un vrai Slack et un vrai Discord, faute de compte. Avant de brancher une vraie équipe migrée : le lien se construit sur l'alias de domaine
épinglé à l'équipe, sinon sur le domaine (`NotificationDispatchService`) — sans alias, une équipe
comme N-Peloton annoncera des liens `www.pedalons.fr` là où biketeam donnait `www.n-peloton.fr`.
