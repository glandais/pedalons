---
id: BILL-13
title: "Quota personnel illimité obtenu en rejoignant une équipe débloquée ouverte"
status: open
group: "Offre gratuite : audit du 28 novembre 2026"
kind: code
e2e: none
recette: prod:todo
verified: 2026-11-28
---

## Reste à faire

`BILL-13` **Quota personnel illimité obtenu en rejoignant une équipe débloquée ouverte (décision)** — relevé à
l'audit du 28 novembre 2026. `PlanLimits.personalPlannerQuota` lève la limite des outils GPX pour tout `UserTeam` dans
une équipe `UNLOCKED` du domaine, quel que soit le rôle (`UserTeamRepository.existsMembershipInTier`), comme le veut le
plan de `BILL-10`. Or les équipes importées de biketeam sont `UNLOCKED` et `joinable` quand elles ne sont pas privées
(`BiketeamMigrationService`) : un clic sur « Rejoindre » suffit pour un planificateur personnel sans limite, borné
seulement par les 300 calculs par jour. **Tranché le 28 novembre 2026** avec `API-227` (les
équipes Essentielle peuvent désormais être ouvertes par leur administration, mais seules les Illimitées lèvent le
quota) : la règle est **gardée** — tout membre d'une équipe Illimitée du domaine, entré d'un clic ou non. Reste à
mesurer combien de personnes en profitent. Encore ouvert : le point de données qui suit. Lié : `planner_saves` garde le `user_id`
jusqu'à 13 mois après l'effacement d'un compte — donnée pseudonyme, à mentionner dans la politique de confidentialité
ou à détacher à l'effacement.
