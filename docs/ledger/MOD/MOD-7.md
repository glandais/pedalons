---
id: MOD-7
title: "Un second signalement du même membre par la même personne est perdu sans le dire"
status: done
done: 2026-12-26
size: "S"
e2e: none
---

## Livré

`MOD-7` **Un second signalement du même membre par la même personne est perdu sans le dire** (2026-12-26, contrat d'API inchangé).

L'unicité de `content_reports` était `(reporter_id, target_type, target_id)`, sans équipe ni statut : signaler quelqu'un dans une
seconde équipe, ou de nouveau après un classement sans suite, répondait 204 sans rien écrire.

- **Un signalement ouvert par personne, équipe et cible** : index unique partiel `uk_content_reports_open` (`V156`), à la place de la
  contrainte. Le double appui reste sans effet ; les signalements décidés s'accumulent comme historique.
- **En deux versions**, à cause du déploiement en roulement : `on conflict do nothing` sans cible d'abord (en production le 26 décembre
  2026), la contrainte ensuite.

**À ne pas défaire**

- **`on conflict do nothing` reste sans cible.**
- **Le seuil de masquage ne compte pas les personnes dont un signalement de cette cible a déjà été classé sans suite** : les
  modérateurs reçoivent le nouveau, mais les trois mêmes personnes ne masquent pas de nouveau un contenu qui vient d'être rétabli.
- L'index est recopié dans `import-test.sql` : les tests ne passent pas Flyway, et JPA ne sait pas l'exprimer.

**Tests** : `ModerationResourceTest` (deux équipes, nouveau signalement après un classement, mêmes trois personnes),
`ReportResourceTest.reportPost_isIdempotent`, `ReportThresholdRaceTest`.
