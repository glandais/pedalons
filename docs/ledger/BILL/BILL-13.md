---
id: BILL-13
title: "Quota personnel illimité obtenu en rejoignant une équipe débloquée ouverte"
status: done
group: "Offre gratuite : audit du 28 novembre 2026"
e2e: none
recette: none
done: 2026-11-29
---

## Livré

`BILL-13` **Quota personnel illimité obtenu en rejoignant une équipe débloquée ouverte** — relevé à l'audit du
28 novembre 2026 : `PlanLimits.personalPlannerQuota` levait la limite des outils GPX pour tout `UserTeam` d'une
équipe `UNLOCKED` du domaine, quel que soit le rôle, et les équipes importées de biketeam sont `UNLOCKED` et
`joinable` quand elles ne sont pas privées : un clic sur « Rejoindre » suffisait pour un planificateur personnel sans
limite. La règle, d'abord gardée le 28 novembre, a été **resserrée le 29 novembre 2026** : seul qui **organise ou
administre** (`ORGANIZER`, `ADMIN`) une équipe Illimitée du domaine en est exempté
(`UserTeamRepository.existsOrganizerMembershipInTier`, qui remplace `existsMembershipInTier`) ; un simple membre
garde ses 10 enregistrements par mois. Contrat `16.12.2` (descriptions seules). Couvert par
`PersonalPlannerQuotaResourceTest` (`aPlainMemberOfAnUnlockedTeam_keepsTheQuota`,
`anOrganizerOfAnUnlockedTeam_isUnlimited`, `anAdministratorOfAnUnlockedTeam_isUnlimited`,
`anOrganizerOfAnUnlockedTeamOfAnotherDomain_keepsTheQuota`). Les libellés du site (`planner.quota.personal`,
`planner.quota.personalLift`) le disent. À ne pas défaire : le rôle `MEMBER` ne lève jamais le quota personnel, sans
quoi rejoindre une équipe ouverte redevient un contournement. Le point de données qui restait ouvert ici est passé
à `BILL-14`.
