---
id: MIG-6
title: "Données exportées mais non importées"
status: open
group: "Mise en production"
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-20
---

## Reste à faire

`MIG-6` **Données exportées mais non importées** : la ville et le pays de l'équipe arrivent
dans l'instantané (`BiketeamSnapshot`) et jusqu'à `BiketeamModel` (`SnapshotBiketeamSource`)
sans que `BiketeamMigrationService` les lise (plan §13, décision 14 ; relu le 2026-12-19) ; à
décider. Le fuseau de l'équipe (`API-60`), lui, est repris tel quel de biketeam depuis le
7 octobre 2026 (`BiketeamMigrationService`) : la ville et le pays n'ont plus cet usage. Les
tags de parcours, qui en faisaient partie, sont importés depuis le 1er octobre 2026
(`MIG-14`).
