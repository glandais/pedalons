---
id: NOTIF-1
title: "Recette du webhook d'équipe"
status: open
kind: recette
priority: P3
e2e: mobile:green
recette: prod:todo
verified: 2026-11-29
---

## Reste à faire

`NOTIF-1` **Recette du webhook d'équipe** contre un vrai Slack, un vrai Discord et un vrai
Mattermost (bouton « Envoyer un test ») — vérifier au passage qu'un `@channel` dans un nom de
sortie ne notifie personne sur Mattermost. Peu pressant : aucune équipe n'a de webhook, ni en
production ni en staging (`team_webhooks` et `team_webhook_deliveries` vides au
16 novembre 2026).
