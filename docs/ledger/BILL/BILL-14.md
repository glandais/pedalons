---
id: BILL-14
title: "planner_saves garde le user_id après l'effacement d'un compte"
status: done
size: "S"
group: "Offre gratuite : audit du 28 novembre 2026"
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`BILL-14` **Le journal du planificateur oublie un compte effacé** (2026-12-08, migration `V115`) — décision du propriétaire :
détacher plutôt que mentionner dans la politique. À l'effacement d'un compte, `PlannerSaveRepository.forgetUser` supprime ses
enregistrements dans les outils GPX, qui ne comptaient que pour lui, et retire son identifiant de ceux faits dans une équipe,
que le quota de l'équipe compte encore. `user_id` devient nullable ; `V115` traite aussi les comptes déjà effacés. Test :
`AccountErasureServiceTest.thePlannerJournalForgetsTheAccount_notTheTeamsSaves`.

À ne pas défaire : ne pas supprimer les enregistrements d'équipe, ce serait rendre du quota à l'équipe.
