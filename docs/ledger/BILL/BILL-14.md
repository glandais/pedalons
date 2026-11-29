---
id: BILL-14
title: "planner_saves garde le user_id après l'effacement d'un compte"
status: open
size: "S"
group: "Offre gratuite : audit du 28 novembre 2026"
kind: decision
priority: P2
verified: 2026-11-29
---

## Reste à faire

`BILL-14` **planner_saves garde le user_id après l'effacement d'un compte** — relevé à l'audit du 28 novembre 2026
(détaché de `BILL-13`). Le journal `planner_saves` garde le `user_id` jusqu'à 13 mois après l'effacement d'un compte
(purge de `PlannerQuotaCleanupScheduler`) : donnée pseudonyme, à mentionner dans la politique de confidentialité ou à
détacher à l'effacement du compte.
