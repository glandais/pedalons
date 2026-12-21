---
id: AUD-21
title: "Pas de hors-ligne — voir `API-23`"
status: open
kind: code
priority: P3
verified: 2026-12-21
e2e: none
---

## Reste à faire

| ID | Thème | Audit | Gravité | Constat |
|---|---|---|---|---|
| `AUD-21` | Mobile | M13 | Mineur | Pas de hors-ligne — voir `API-23` |

Relu le 2026-12-21 : le hors-ligne n'est toujours pas livré. Il demande un stockage local dans l'app, que
`updatedSince` (`API-23`, livrée) peut alimenter. `API-22` (`ETag`) et `API-24` (images signées) sont
écartées et ne l'auraient pas donné ; `API-25` (`blurHash`, ouverte) ne porte que sur l'attente des images.
