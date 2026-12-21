---
id: NOTIF-23
title: "Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam"
status: open
size: "M"
kind: recette
priority: P3
e2e: web:green
recette: browser:done android:done prod:todo
verified: 2026-12-20
---

## Reste à faire

`NOTIF-23` **Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam** —
biketeam envoyait chaque message laissé sur une sortie ou un voyage vers un second canal Mattermost
(`mattermostMessageChannelID` : « Nouveau message », le texte, « Pour répondre : » et le lien —
`MattermostService.notify`). Le webhook d'équipe de Pédalons n'annonce que les publications, les
annulations et les changements de date ou de lieu (`TeamWebhookMessages`), et la migration ne
reprend pas les intégrations (plan de migration biketeam, §14).

Décidé le 16 décembre 2026 :

- **Un second webhook, facultatif**, propre aux commentaires, à côté de celui des annonces : une
  équipe peut garder son canal d'annonces sans commentaires (celui de N-Peloton les interdit) et
  envoyer la discussion ailleurs. Même règles que le premier (https public, adresse masquée sauf le
  service et les quatre derniers caractères, format déduit de l'adresse, langue, bouton de test,
  dernier envoi, nouvelles tentatives).
- **L'auteur n'est jamais nommé** : le canal est hors de Pédalons et peut être lu par des personnes
  qui ne sont pas membres de l'équipe — même règle que `MemberNamesVisibility` (`API-144`). Le
  message porte le sujet (sortie ou voyage), le texte du commentaire et le lien pour répondre.

## Codé le 16 décembre 2026 (branche `feat/webhook-commentaires`, contrat `21.8.0`)

- **Données** : deux tables à part, `team_comment_webhooks` et `team_comment_webhook_deliveries`
  (`V131`), plutôt qu'une colonne « purpose » sur `team_webhooks` : la version précédente lit
  `team_webhooks` par `firstResultOptional()` et réclame toute livraison en attente — avec deux
  lignes par équipe, elle aurait envoyé les annonces au salon des commentaires et un commentaire
  avec le texte commun qui nomme son auteur. À ne pas défaire. Colonnes communes dans
  `TeamWebhookBase` / `TeamWebhookDeliveryBase` (`@MappedSuperclass`).
- **API** : `GET`/`PUT`/`DELETE /api/teams/{teamSlug}/webhook/comments` et `POST …/comments/test`,
  mêmes DTO et mêmes règles que le webhook des annonces (portée `MSO`) ;
  `TeamDashboardAdminDto.commentWebhook` facultatif, pour qu'un site neuf supporte l'ancien backend.
- **Relais** : l'événement existant (`CommentOnPublication`, `CommentReplied`) — aucun
  `NotificationType` ajouté, aucun enum du contrat changé. Commentaires des sorties, des voyages et
  de leurs étapes, réponses comprises ; ni articles, ni parcours, ni brouillons. Délai de grâce de
  2 min (`pedalons.notifications.comment-webhook.delay-seconds`, pas de modification de
  commentaire : corriger, c'est supprimer et réécrire) ; à l'envoi, le commentaire est relu
  (supprimé, sujet supprimé ou repassé en brouillon, autre équipe → `SKIPPED`), et une livraison
  de plus de 24 h n'est plus envoyée (retour arrière puis redéploiement).
- **Message** : le sujet, sa date, le texte cité, le lien pour répondre ; **jamais l'auteur**, ni
  dans le texte ni dans le JSON générique. Markdown échappé hors des adresses (Mattermost et
  Discord), mentions neutralisées, longueur Discord.
- **Clients** : section « Webhook des commentaires » dans les paramètres de l'équipe sur le site
  et ligne du même nom dans l'application, tableaux de bord admin ; aide `webhook` et
  `data-account` (un commentaire déjà relayé reste dans le salon), politique de confidentialité et
  CGU (fr/en) mises à jour, `docs/OFFRES.md`, `docs/PRODUCT_SHEET.md`.
- **Tests** : `TeamCommentWebhookTest` (12), `NotificationPhase5UnitTest`, `NotificationPhase5Test`,
  `TeamDashboardResourceTest`, `PermanentDeleteResourceTest`, `DelegatedScopeInventoryTest`,
  `DelegatedTokenResourceTest` verts le 16 décembre 2026 ; Vitest (`TeamWebhookSettings.test.tsx`,
  `TeamDashboard.test.tsx`) et suite Flutter verts ; e2e `flow-team.e2e.ts` vert le 16 décembre 2026.

Capture `webhook-comments-form` de l'aide prise. Réglages vus le 16 décembre 2026 dans l'application (Pixel 6a) et sur le site (bureau et
téléphone émulé) : section à part, adresses en http, locale ou privée refusées. Reste : faire relire
les textes légaux avant la mise en production, et la recette dans un vrai salon Mattermost (délai de 2 min, emojis, lien collé, `@channel`).
Suites : `NOTIF-24` livrée, `NOTIF-25` écartée.

Relu le 2026-12-20 : le code est celui décrit ci-dessus (`TeamWebhookService`, `NotificationDispatchService`, tableau
de bord admin du site). En production (lecture seule), la version servie est la 21.25.0 (`dbe55dc`), les
migrations vont jusqu'à `V138` (donc `V131` appliquée), la table `team_comment_webhooks` existe et est vide : aucune
équipe n'a encore configuré de webhook des commentaires, alors qu'une équipe a celui des annonces. La recette dans un
vrai salon n'a donc pas pu être faite : `prod:todo` reste juste.
