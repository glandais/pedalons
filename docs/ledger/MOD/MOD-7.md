---
id: MOD-7
title: "Un second signalement du même membre par la même personne est perdu sans le dire"
status: open
size: "S"
kind: code
priority: P2
e2e: none
verified: 2026-12-26
---

## Livré

`MOD-7`, **première version** (2026-12-26) : `ContentReportRepository.insertIfAbsent` écrit `on conflict do nothing` **sans cible**. Rien ne
change pour qui signale ; c'est ce qui permettra à cette version de tourner à côté de la suivante pendant le déploiement en roulement.

## Reste à faire

`MOD-7` **Un second signalement du même membre par la même personne est perdu sans le dire** (relevé le 2026-12-22, relecture du code).

L'unicité de `content_reports` est `(reporter_id, target_type, target_id)`, sans équipe ni statut, et `ReportService.report` sort en
silence quand la ligne existe : 204, mais ni file, ni notification. Pour un membre, `target_id` est l'id de la personne, le même dans
toutes ses équipes.

- **Autre équipe** : signaler quelqu'un dans l'équipe A puis dans l'équipe B ne prévient jamais les modérateurs de B, contre la règle
  du [plan](../../plans/archive/2026-09-24-signalement.md) (« un membre signalé dans deux équipes doit prévenir les modérateurs des
  deux »).
- **Après un classement sans suite** : un nouveau signalement, des mois plus tard et pour un autre motif, n'arrive nulle part. C'est un
  effet de la règle écrite (« même signaleur + cible → rien de neuf »).

**À faire, une fois la première version en production** : une migration remplace `uk_content_reports_reporter_target` par l'index unique
partiel `(reporter_id, team_id, target_type, target_id) where status = 'OPEN'` ; le double appui reste sans effet. Relire ce qui compte
sur l'unicité actuelle (`NotificationRepository`, `findReportedTargetIds`, le seuil de `ReportService`). À livrer avant `MSG-2`.
Tests : même signaleur dans deux équipes, nouveau signalement après un classement.

Établi par lecture du code.
