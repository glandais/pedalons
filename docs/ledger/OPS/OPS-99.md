---
id: OPS-99
title: "restore.sh remet le site en ligne et annonce « restore complete » même quand pg_restore a échoué"
status: open
size: "S"
kind: code
priority: P2
e2e: none
verified: 2026-12-22
---

## Reste à faire

`OPS-99` **restore.sh remet le site en ligne et annonce « restore complete » même quand pg_restore a échoué** (relevé le 2026-12-22, relecture du code).

Sur un code non nul de `pg_restore` (ou du déchiffrement, `pipefail`), `scripts/restore.sh` n'écrit qu'un avertissement, copie MinIO,
remonte backend et frontend, et finit sur « restore complete » si `GET /api/config` répond 200. Une restauration coupée à mi-chemin
peut donc rendre un site aux tables vides, ou sans leurs contraintes et index. Une table principale absente ferait, elle, échouer le
résumé. L'instantané n'est pas touché, on peut recommencer.

Une cause possible est dans le script : il attend l'état `healthy`, fondé sur `pg_isready` par la socket, alors que
`postgres-upgrade.sh` sonde en TCP parce que le serveur temporaire d'initdb répond déjà sur la socket. Course non démontrée.

**À faire** : s'arrêter avant de remonter backend et frontend, avec un message de reprise et une option pour passer outre ; sonder en
TCP. **À mesurer d'abord** pendant l'exercice d'`OPS-89` : un code non nul est peut-être habituel sur une base PostGIS neuve.

Établi par lecture, rien n'a été exécuté.
