---
id: ISSUE-13
title: "Une panne de GitHub ou un jeton expiré ne fait plus abandonner signalements et plantages"
status: open
size: "S"
kind: recette
priority: P2
e2e: none
recette: prod:todo
verified: 2026-12-22
---

## Reste à faire

`ISSUE-13` **Lancer les tests, puis constater en production que les lignes abandonnées repartent.** Tant que ce n'est pas vu, un
signalement de membre abandonné pendant une panne peut n'avoir toujours pas d'issue.

- **Avant de fusionner** : les tests backend ci-dessous sont écrits et compilés, **pas lancés** (nuit du 2026-12-22, sur le Mac mini,
  sans optiplex) :
  `mvn test -Dtest='Feedback*Test,ErrorSignature*Test,GitHubIssueClientTest,EnumCheckConstraintsTest,ArchitectureTest'`.
- **Avant de déployer** : compter les lignes `FAILED` (requête dans [OPERATIONS.md](../../OPERATIONS.md#when-github-does-not-answer)).
  Leur nombre en production n'a jamais été regardé, et chacune ouvrira une issue : au plus 10 plantages par jour, tous les
  signalements dans les minutes qui suivent.
- **Après** : ces lignes sont passées en `CREATED`, et le journal ne montre d'`ERROR` du worker que pour un 422.

## Livré

`ISSUE-13` **Une panne de GitHub ou un jeton expiré ne fait plus abandonner signalements et plantages** (2026-12-22, contrat inchangé,
migration `V142__feedback_github_retry.sql`). Avant, `FeedbackGithubWorker` comptait toute `GitHubException` et posait `FAILED` au
cinquième essai, à raison d'un essai toutes les 30 s : deux minutes de panne suffisaient, et rien ne relisait la ligne.

- **Le recul** : chaque échec double l'attente de la ligne, de 1 minute à 1 heure (`github_failures`, `github_retry_at`). L'échéance est
  filtrée dans les requêtes, puis revérifiée sous le bail d'`ISSUE-8`. Un succès remet les deux à zéro.
- **L'abandon** : seul un 422 compte (`GitHubException.isContentRefused()`, `github_attempts`), et le cinquième pose `FAILED`, avec une
  ligne `ERROR`. Tout le reste (400, 401, 403, 404, 410, 429, 5xx, injoignable, réponse illisible ou sans numéro d'issue) attend, en
  `WARN` avec l'heure du prochain essai.
- **La réouverture** d'une régression recule de la même façon et n'est jamais abandonnée ; elle repartait toutes les 30 s.
- **Une signature sans occurrence** (toutes purgées) reste `PENDING` et repart avec l'occurrence suivante ; elle passait `FAILED`.
- **La migration** remet les lignes `FAILED` en `PENDING`, et à zéro les essais des lignes en attente, qui comptaient des pannes.

**À ne pas défaire** : ne pas compter un 404 ou un 410 contre la ligne (GitHub répond 404 pour un dépôt privé que le jeton ne voit pas,
410 quand les issues sont désactivées) ; ne pas compter les pannes dans `github_attempts`, que l'ancienne version lit encore pendant un
déploiement ; garder l'échéance dans les requêtes, sinon vingt lignes en attente bloquent les suivantes.

**Limite connue** : si GitHub crée l'issue mais que sa réponse se perd, l'essai suivant en ouvre une autre. C'était déjà le cas.

Tests, contre `FakeGitHub` et jamais le vrai GitHub : `FeedbackGithubWorkerRetryTest`, `FeedbackGithubRetryMigrationTest`,
`GitHubIssueClientTest`, `FeedbackResourceTest.feedback_isRetried_thenGivenUp`,
`FeedbackVisitorJourneyTest.aGitHubOutage_leavesTheReportPending_untilItsRetryIsDue`. **Vérifié le 2026-12-22 sans les lancer** :
compilation, Checkstyle, règles d'`ArchitectureTest`, requêtes HQL du worker validées contre le mapping, courbe du recul et tri des
codes. **Pas vérifié** : le worker en marche, et la migration sur une base.
