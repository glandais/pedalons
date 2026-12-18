---
id: OPS-89
title: "Exercice de restauration jamais mené depuis une autre machine"
status: open
size: "M"
kind: externe
priority: P2
recette: prod:todo
verified: 2026-12-18
---

## Reste à faire

`OPS-89` **Exercice de restauration jamais mené depuis une autre machine** (audit de février,
I20, « Critique ») — la procédure est écrite (`docs/OPERATIONS.md`, « Restore drill from another
machine ») et `scripts/restore.sh --force` sait poser un instantané `pedalons-prod` dans un
environnement d'un autre nom, mais personne ne l'a déroulée de bout en bout : on ne sait pas si
une restauration réussirait aujourd'hui, ni combien de temps elle prend. À faire sur une machine
qui n'est pas l'hôte de production : volume LUKS de l'hôte de sauvegarde ouvert, clé `age` dans
`/dev/shm` puis effacée, restauration de PostgreSQL et de MinIO, pile démarrée sur le résultat,
quelques pages vérifiées (une sortie avec sa trace, une image, une connexion). Consigner sous
« Livré » la date, l'instantané restauré, la durée et ce qu'il a fallu corriger dans la
procédure. Pas de code : c'est un geste d'exploitation, d'où `kind: externe`.

L'audit de février et le contexte d'`AUD` le citaient sous `OPS-8`, une entrée qui n'a jamais été
créée ; ce numéro-ci la remplace.
