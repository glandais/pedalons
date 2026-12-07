---
id: SEC-55
title: "D'autres quotas gardent le motif compter-puis-insérer fermé par `SEC-49`"
status: open
size: "S"
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-07
---

## Reste à faire

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-55` | — | relu avec `SEC-49` | À valider | D'autres quotas gardent le motif compter-puis-insérer fermé par `SEC-49` |

Relevé en corrigeant `SEC-49`. Même remède : un verrou avant le comptage, tenu le temps d'une
transaction courte, sans e-mail envoyé sous ce verrou. Relire les quotas par fenêtre du backend
(`countRecent…`, `count…Since`) pour en dresser la liste.
