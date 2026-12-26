---
id: MSG-2
title: "Messagerie, lot 1 : discussion d'une sortie et canal de groupe, avec une équipe pilote"
status: open
size: "L"
group: "Messagerie interne (plan du 26 décembre 2026)"
kind: code
priority: P2
e2e: web:green mobile:todo
recette: browser:todo phone-web:todo
verified: 2026-12-26
---

## Livré

`MSG-2` **Messagerie, lot 1, serveur et site** (2026-12-26) — lot 1 du [plan du 2026-12-26](../../plans/2026-12-26-messagerie.md), §6, §7, §9, §11 et §12, sur `MSG-1`. API 23.8.0, migration `V158`. Éteint partout : un admin de la plateforme l'active équipe par équipe.

- **API** (`api.messaging`, onze opérations, session de membre seulement) : conversations du membre, discussion et canaux d'une sortie, lecture par page ou depuis un `rev`, envoi, correction, suppression, lu jusqu'à, notifications, fermeture.
- **Direct** : événement `message` sur `GET /api/me/changes`, avec la conversation et un numéro, jamais un texte ; le site ne redemande que ce qui a changé, à la reconnexion aussi. Sans flux, une conversation ouverte est relue toutes les 30 secondes.
- **Push** : dix secondes après le message, un par conversation, nom et sortie sans le texte ; rien si la personne a déjà lu.
- **Site** : discussion à la place des commentaires sur la page de la sortie, avec le canal du groupe choisi dans la barre ; bouton « Discussion » en tête ; page Messages (`/messages`) ; icône à côté de la cloche. Un message écrit hors réseau repart seul, sous le même identifiant.
- **Commentaires** : repris en messages sous leur identifiant à l'activation, rendus à la désactivation. Les apps installées et le MCP continuent de les lire et d'en écrire (`RideCommentMessages`).
- **Modération** : signalement d'un message avec les cinq précédents, chiffrés ; masqué à trois signalements ; 20 messages par minute, 15 minutes pour corriger.
- **Conservation** : purge à 24 mois chaque nuit, effacement de compte, export personnel (`content/messages.json`).
- **Coupure d'urgence** par domaine (« Suspendre la messagerie »). Procédure d'activation : [OPERATIONS.md](../../OPERATIONS.md#internal-messaging).

**À ne pas défaire**

- **Les messages d'un canal de groupe ne deviennent jamais des commentaires**, à la désactivation non plus : toute l'équipe les lirait.
- **La discussion est sous la carte et les groupes**, à la place des commentaires, et non à droite de la carte comme sur la maquette : la page réelle y tient déjà sa carte. Le bouton « Discussion » en tête y mène.
- **Aucun message dans une page rendue par le serveur** (pas de `prefetch` sur `/messages`), ni dans le stockage du navigateur : brouillons et envois en attente restent en mémoire.
- **« Lisible par… » reste au-dessus du champ**, toujours.
- **Un message de groupe ne s'ouvre pas à qui rejoint puis quitte** : le droit se recalcule à chaque lecture, et le site cesse de montrer ce qu'il tenait.

**Tests** : `MessagingAccessMatrixTest`, `RideMessagingTest`, `ConversationResourceTest`, `MessagingRideCommentResourceTest` (toute la suite des commentaires, rejouée sur une équipe activée), `MessageSignalTest`, `ModerationResourceTest` ; site : `thread.test.ts`, `RideDiscussion.test.tsx`, `MessagesPage.test.tsx`, `changeStream.test.ts`, `flow-messaging.e2e.ts`.

## Reste à faire

- **App** : les mêmes écrans et l'envoi hors réseau, dans une seconde pull request ; `contracts/routes.yaml` porte `messages` et `conversation` à `mobile: false` d'ici là, et un push ouvre la sortie, où l'app lit la discussion comme des commentaires.
- **Pilote** : `MESSAGES_ENCRYPTION_KEY` dans le `.env` de chaque environnement, puis l'équipe de recette, puis N-Peloton quand le propriétaire le décide. Rien n'est activé avant l'app.
- **Aide** : l'article sur les discussions, et les mentions dans [signaler ou bloquer](../../../frontend/src/pages/help/content/report-block.fr.md) et [le webhook](../../../frontend/src/pages/help/content/webhook.fr.md) (celui des commentaires s'arrête pour une équipe activée), avant d'ouvrir au-delà du pilote, avec `LEGAL-36` : d'ici là, presque personne n'a la messagerie.
- **Fin du pilote** : effacer les commentaires d'origine, gardés en clair pour le retour en arrière.
