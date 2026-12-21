---
id: SEC-55
title: "D'autres quotas gardent le motif compter-puis-insérer fermé par `SEC-49`"
status: done
size: "S"
e2e: none
recette: none
done: 2026-12-21
---

## Livré

Relevé en corrigeant `SEC-49`. Deux services comptaient puis inséraient sans verrou : les invitations d'équipe (plafonds par
personne, par équipe et par adresse) et les signalements (rapports et erreurs, avec ou sans session). Des requêtes
simultanées dépassaient leurs plafonds. Les autres quotas par fenêtre comptés en base étaient déjà sous verrou.

Correctif, sans changement de contrat ni migration :

- `AdvisoryLock` (verrou consultatif PostgreSQL, tenu jusqu'à la fin de la transaction) remplace les deux copies de
  `AuthFailureRepository` et `PlannerSaveRepository` ; les clés n'ont pas changé.
- `FeedbackService` prend un verrou avant chacun de ses quatre comptages. Les plafonds par adresse des visites
  (`VisitorFeedbackGuard`) restent en mémoire, contrôlés avant.
- `TeamInvitationService.invite` n'est plus `@Transactional` : l'invitation est comptée et enregistrée sous verrou dans une
  transaction courte, l'e-mail part après le commit, puis la notification est publiée. Si l'envoi échoue, la nouvelle
  invitation est supprimée, la précédente redevient valable, et l'essai ne compte dans aucun quota. Si seule la
  notification échoue, l'erreur est journalisée et l'invitation reste.

Tests : `TeamInvitationRateLimitRaceTest`, `FeedbackRateLimitRaceTest` (le plafond des erreurs sans session n'a pas de test
de course).

À ne pas défaire :

- l'ordre des verrous d'`invite` : personne, équipe, adresse, puis la ligne de l'équipe (`TeamMemberLimit`). Un admin de la
  plateforme, exempté du plafond de membres, ne prend cette ligne qu'à l'insertion : l'ordre inverse permet un interblocage ;
- l'e-mail hors de la transaction, comme pour `SEC-49` ;
- la suppression de la nouvelle invitation avant le rétablissement de la précédente (`uk_team_invitations_pending`).

Limite acceptée : deux envois qui échouent en même temps vers la même adresse, pour la même équipe, peuvent rétablir une
invitation dont l'e-mail n'est jamais parti. L'admin la voit en attente et peut la renvoyer.
