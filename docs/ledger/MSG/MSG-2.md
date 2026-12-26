---
id: MSG-2
title: "Messagerie, lot 1 : discussion d'une sortie et canal de groupe, avec une équipe pilote"
status: open
size: "L"
group: "Messagerie interne (plan du 26 décembre 2026)"
kind: code
priority: P2
e2e: web:todo mobile:todo
verified: 2026-12-26
---

## Reste à faire

`MSG-2` **Messagerie, lot 1 : discussion d'une sortie et canal de groupe, avec une équipe pilote** — lot 1 du [plan du 2026-12-26](../../plans/2026-12-26-messagerie.md), §6, §7, §9, §11 et §12. Bâti sur `MSG-1`.

Aujourd'hui, les commentaires d'une sortie s'adressent à toute l'équipe : un groupe n'a aucun endroit pour s'organiser entre personnes inscrites.

- **Site et app** : discussion de la sortie, canal de groupe qui suit la barre des groupes (`WEB-310`, `MOB-244`), page Messages, non lus, icône à côté de la cloche.
- **Livraison** : événement `message` sur `GET /api/me/changes`, sans texte ; `sinceRev`, démarrage à froid, repli sans SSE, envoi hors réseau.
- **Push** : file par conversation et par personne, nom et conversation, jamais le texte. Aucun `NotificationType` ajouté.
- **Modération** : signalement d'un message, blocage, `@AcceptableText`, limites d'envoi, correction pendant 15 minutes.
- **Commentaires de sortie** : reprise en messages, façade de l'API des commentaires pour les apps installées et le MCP, webhook des commentaires arrêté pour l'équipe activée.
- **Conservation** : purge à 24 mois, effacement de compte, export personnel.
- **Avant le premier déploiement** : `MESSAGES_ENCRYPTION_KEY` dans le `.env` de chaque environnement. La reprise est légère : 76 commentaires sur 21 sorties en production le 26 décembre 2026, aucun sur les voyages ni les étapes.
- **Activation** par équipe, une équipe pilote d'abord ; coupure d'urgence par la plateforme.
