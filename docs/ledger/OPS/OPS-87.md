---
id: OPS-87
title: "e2e.sh sans clé Stadia échoue à l'interpolation au lieu de simuler le routeur"
status: done
done: 2026-12-18
size: "S"
---

## Livré

`OPS-87` **e2e.sh sans clé Stadia échouait à l'interpolation au lieu de simuler le routeur** — sur un checkout sans
`.env` et sans `STADIAMAPS_API_KEY` dans le shell, `scripts/e2e.sh up` annonçait « the planner simulates the router »
puis s'arrêtait : `docker-compose.yml` exige la clé par `${STADIAMAPS_API_KEY:?set it in .env}`, interpolé avant que
`docker-compose.e2e.yml` ne la rende facultative. Constaté le 2026-12-18 depuis un worktree, puis au premier passage
du workflow Patrol (`MOB-37`), dont les quatre lots se sont arrêtés au démarrage de la pile : il ne passe
volontairement aucun secret.

`ensure_routing_key` exporte maintenant une valeur factice (`e2e-no-routing`) à côté de `E2E_NO_ROUTING=1`. **À ne pas
défaire** : `docker-compose.yml` garde son `:?`, qui arrête un déploiement sans clé.
