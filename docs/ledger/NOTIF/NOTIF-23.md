---
id: NOTIF-23
title: "Relayer les commentaires d'une sortie ou d'un voyage vers un canal d'équipe, comme biketeam"
status: done
size: "M"
e2e: web:green
done: 2026-12-22
recette: browser:done android:done
---

## Livré

`NOTIF-23` : biketeam envoyait les messages laissés sur une sortie ou un voyage vers un second canal ; Pédalons n'annonçait que les
publications, les annulations et les changements. Décidé le 16 décembre 2026 : **un second webhook, facultatif**, à côté de celui des
annonces, et **l'auteur n'est jamais nommé**, le canal pouvant être lu hors de l'équipe (même règle qu'`API-144`).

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
téléphone émulé) : section à part, adresses en http, locale ou privée refusées. Suites : `NOTIF-24` livrée, `NOTIF-25` écartée.

**Vu le 2026-12-22 sur staging**, dans un vrai salon Mattermost : un commentaire et sa réponse arrivent deux minutes après, sans nom
d'auteur, avec le lien pour répondre ; l'emoji passe, l'adresse collée reste un lien, `@channel` et `*gras*` restent du texte ; un
commentaire supprimé avant l'envoi n'arrive pas. En production, aucune équipe n'a encore réglé ce webhook.

**Corrigé le même jour** : la réponse arrivait au-dessus de son commentaire. Un lot était réclamé dans l'ordre, puis relu sans
`order by` (`findWithContent`) ; les deux files, commentaires et annonces, le relisent maintenant par échéance puis par identifiant.
Test : `TeamCommentWebhookTest.commentsOfOneBatch_arePostedInTheOrderTheyWereWritten`. **À ne pas défaire.** La relecture des textes
légaux est `LEGAL-34`.
