---
id: MSG-1
title: "Messagerie, lot 0 : tables, contrôle d'accès, chiffrement, curseurs"
status: open
size: "L"
group: "Messagerie interne (plan du 26 décembre 2026)"
kind: code
priority: P2
e2e: none
verified: 2026-12-26
---

## Reste à faire

`MSG-1` **Messagerie, lot 0 : tables, contrôle d'accès, chiffrement, curseurs** — lot 0 du [plan du 2026-12-26](../../plans/2026-12-26-messagerie.md), §2 à §5. Rien de visible.

- **Tables** `conversations`, `messages`, `conversation_members` ; les trois autres viennent avec leur lot.
- **Contrôle d'accès** : le dépôt des messages n'accepte qu'un `ReadableConversation`, fabriqué par le seul contrôleur d'accès. Aucun passe-droit pour l'administration de la plateforme, 404 et jamais 403, `@MemberSessionOnly`.
- **Chiffrement** AES-256-GCM sur le modèle de `TokenEncryptionService`, clé dédiée avec rotation, identifiants du message et de la conversation liés au texte. La clé entre dans `docs/OPERATIONS.md` (sauvegarde à part, restauration).
- **Curseurs** `seq` et `rev` avancés dans le même `UPDATE … RETURNING`, envoi idempotent par `clientId`.
- **Preuves** : matrice de tests conversation × rôle, test d'inventaire des endpoints, modèle TLA+ de `seq`, `rev` et de la reprise dans `docs/formal/`.
- Relever en production le nombre de commentaires, pour calibrer la reprise de `MSG-2`.
