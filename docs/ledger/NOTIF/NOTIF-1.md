---
id: NOTIF-1
title: "Recette du webhook d'équipe"
status: open
kind: recette
priority: P3
e2e: mobile:green
recette: prod:todo
verified: 2026-12-16
---

## Reste à faire

`NOTIF-1` **Recette du webhook d'équipe** contre un vrai Slack, un vrai Discord et un vrai
Mattermost (bouton « Envoyer un test ») — vérifier au passage qu'un `@channel` dans un nom de
sortie ne notifie personne sur Mattermost. Peu pressant : aucune équipe n'a de webhook, ni en
production ni en staging (`team_webhooks` et `team_webhook_deliveries` vides au
16 novembre 2026).

Mattermost en production, 16 décembre 2026 : webhook entrant (pas de compte bot ni de jeton,
contrairement à biketeam qui postait par `/api/v4/posts`) créé sur un canal privé de recette,
branché sur l'équipe `recette-tests-autorisees-equipe-privee`. Reçus et lisibles : le message de
test, un article, une sortie, son annulation, un voyage — titre en gras, lien sous libellé. Les
liens pointent vers `https://www.pedalons.fr/teams/…/{rides,posts,trips}/…` et le site redirige
vers `/equipes/…/{sorties,articles,voyages}/…` : la bonne page s'ouvre. Le texte a montré deux
défauts, suivis à part : les phrases de l'e-mail d'une personne inscrite (`NOTIF-21`), les groupes
et la fin d'un voyage absents (`NOTIF-22`) ; le relais des commentaires qu'offrait biketeam est
`NOTIF-23`.

Reste : une modification de sortie (date, puis point de départ), une sortie nommée avec `@channel`
(personne ne doit être notifié) et une avec `*gras*` ou `_x_` (échappement), puis Slack et
Discord. Avant de brancher une vraie équipe migrée : le lien se construit sur l'alias de domaine
épinglé à l'équipe, sinon sur le domaine (`NotificationDispatchService`) — sans alias, une équipe
comme N-Peloton annoncera des liens `www.pedalons.fr` là où biketeam donnait `www.n-peloton.fr`.
