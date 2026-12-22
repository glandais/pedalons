---
id: ISSUE-13
title: "Deux minutes de panne de GitHub, ou un jeton expiré, font abandonner pour de bon signalements et plantages"
status: open
size: "S"
kind: code
priority: P2
e2e: none
verified: 2026-12-22
---

## Reste à faire

`ISSUE-13` **Deux minutes de panne de GitHub, ou un jeton expiré, font abandonner pour de bon signalements et plantages** (relevé le 2026-12-22, relecture du code).

`FeedbackGithubWorker` compte toute `GitHubException` (401, 403, 5xx, injoignable) et pose `FAILED` au cinquième essai, à raison d'un
essai toutes les 30 s : environ deux minutes. Rien ne remet une ligne `FAILED` en `PENDING`, ni ne la montre à l'administration. Un
signalement de membre n'ouvre alors jamais d'issue ; une signature de plantage en `FAILED` n'en ouvrira plus jamais, quel que soit le
nombre de personnes touchées ensuite. La ligne reste en base.

L'abandon après cinq essais est voulu (`feedback_isRetried_thenGivenUp`), pas la durée qu'il couvre.

**À faire** : espacer les essais (échéance doublée à chaque échec, comme les vignettes) ; ne pas compter ce qui ne tient pas à la
ligne (401, 403, 429, 5xx, injoignable) ; garder l'abandon pour un refus du contenu (422) et le journaliser en erreur ; remettre en
`PENDING` les lignes `FAILED` existantes par migration.

Établi par lecture du code ; le nombre de lignes `FAILED` en production n'a pas été regardé.
