---
id: API-8
title: "Voisins de publication (`prev`/`next`) — absents de tout le contrat `11.5.1` (balayage de tous les schémas le…"
status: open
group: "Petites évolutions d'API qui suppriment chacune une dégradation nommée"
kind: code
priority: P3
e2e: mobile:todo
verified: 2026-12-20
---

## Reste à faire

| ID | Manque | Écrans | Dégradation actuelle |
|---|---|---|---|
| `API-8` | Voisins de publication (`prev`/`next`) — absents de tout le contrat `11.5.1` (balayage de tous les schémas le 16 octobre 2026) | 31 | Navigation rendue seulement depuis un fil déjà chargé |

Relu le 2026-12-20 contre `contracts/openapi.yaml` (21.25.0, la version servie en production, commit `dbe55dc`, lue sur `/api/version`) : aucun voisin `prev`/`next` de publication dans le contrat ; seul un `next` sans rapport (chemin de retour de la connexion centrale). Reste à faire inchangé.
