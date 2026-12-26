---
id: MSG-1
title: "Messagerie, lot 0 : tables, contrôle d'accès, chiffrement, curseurs"
status: done
done: 2026-12-26
size: "L"
group: "Messagerie interne (plan du 26 décembre 2026)"
e2e: none
---

## Livré

`MSG-1` **Messagerie, lot 0 : tables, contrôle d'accès, chiffrement, curseurs** (2026-12-26) — lot 0 du [plan du 2026-12-26](../../plans/2026-12-26-messagerie.md), §2 à §5. Rien de visible : aucun endpoint, contrat d'API inchangé.

- **Tables** (`V154`) : `conversations`, `conversation_members`, `messages`. Additif, la version précédente ne les voit pas.
- **Contrôle d'accès** : `ConversationAccess` répond seul à « qui lit, qui écrit », à chaque requête, et fabrique seul le `ReadableConversation` sans lequel `MessageRepository` ne se laisse pas appeler.
- **Chiffrement** : `MessageCipher`, AES-256-GCM sous `MESSAGES_ENCRYPTION_KEY`, identifiants de la conversation et du message liés au texte ; `MessageReencryption` réécrit tout sous la nouvelle clé pendant une rotation. Procédure dans [OPERATIONS.md](../../OPERATIONS.md#rotating-the-secrets).
- **Envoi et reprise** : `MessageService` (envoyer, corriger pendant 15 minutes, supprimer, changements depuis un `rev`, page, lu jusqu'à).

**À ne pas défaire**

- **Aucun passe-droit de la plateforme** dans `ConversationAccess` ; aucune application ni aucun appareil ; sur le domaine d'une équipe, ses conversations seulement.
- **404 à qui ne peut pas lire, 403 à qui lit sans écrire** : la seconde réponse n'apprend rien. Sans compte, `@Logged` refuse avant toute recherche.
- **`seq` et `rev` se prennent sous le verrou de la conversation**, tenu jusqu'à la validation, et **la tête se lit avant les lignes**. Une séquence, un TSID ou l'ordre inverse font manquer un message pour de bon (`docs/formal/messaging/`).
- **`ride_group_id` n'est pas une clé étrangère** : un groupe est supprimé en dur, et un `SET NULL` ferait de son canal celui de toute la sortie. Le groupe disparu, l'organisation seule lit encore.
- **`read_policy` ne change jamais** : l'élargir montrerait d'anciens messages à qui ils n'étaient pas destinés.
- **Sans clé, le serveur démarre** et la messagerie refuse d'écrire : jamais de texte en clair.
- **Supprimer son message ne demande que de pouvoir lire** la conversation, même fermée.

**Tests** : `MessagingAccessMatrixTest` (17 conversations × 19 profils × chaque méthode de `MessageService`, et échec si une méthode n'y figure pas), `MessageServiceTest`, `MessageCipherTest`, trois règles d'`ArchitectureTest` (dont `@MemberSessionOnly` sur tout futur endpoint de `api.messaging`), modèle TLA+ `MessageSync`.

Le relevé du nombre de commentaires en production, prévu ici, est passé à `MSG-2`.
