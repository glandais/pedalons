---
id: OPS-87
title: "e2e.sh sans clé Stadia échoue à l'interpolation au lieu de simuler le routeur"
status: open
size: "S"
kind: code
priority: P3
verified: 2026-12-18
---

## Reste à faire

`OPS-87` **e2e.sh sans clé Stadia échoue à l'interpolation au lieu de simuler le routeur** — sur un checkout sans `.env` (un worktree neuf) et sans `STADIAMAPS_API_KEY` dans le shell,
`scripts/e2e.sh up` annonce « the planner simulates the router » (`ensure_routing_key`, qui pose
`E2E_NO_ROUTING=1`) puis s'arrête : `docker-compose.yml` exige la clé par `${STADIAMAPS_API_KEY:?set it in .env}`,
interpolé avant que `docker-compose.e2e.yml` ne la rende facultative (`${STADIAMAPS_API_KEY:-}`). Le chemin
documenté « sans clé » ne marche donc que si une valeur quelconque est exportée. Correctif probable : dans
`ensure_routing_key`, exporter une valeur factice quand aucune clé n'est trouvée, à côté de `E2E_NO_ROUTING=1`.
Constaté le 2026-12-18 en lançant les e2e de `WEB-312` depuis un worktree (contourné par
`STADIAMAPS_API_KEY=e2e-dummy-no-routing`).
