---
id: SEC-55
title: "D'autres quotas gardent le motif compter-puis-insérer fermé par `SEC-49`"
status: open
size: "S"
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-20
---

## Reste à faire

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-55` | — | relu avec `SEC-49` | À valider | D'autres quotas gardent le motif compter-puis-insérer fermé par `SEC-49` |

Relevé en corrigeant `SEC-49`. Même remède : un verrou avant le comptage, tenu le temps d'une
transaction courte, sans e-mail envoyé sous ce verrou. Relire les quotas par fenêtre du backend
(`countRecent…`, `count…Since`) pour en dresser la liste.

**Relu le 2026-12-20** (liste dressée contre le code). Déjà sous verrou : les envois d'e-mail d'`AuthService` (code,
inscription, réinitialisation, changement d'adresse : verrou de compte ou `lockUntilEndOfTransaction`, `SEC-35`, `SEC-59`),
les messages des annonces (`AdService.recordContact`, compte verrouillé) et les enregistrements du planificateur
(`PlannerQuota`, `lockUntilEndOfTransaction`). **Restent sans verrou** : les trois plafonds d'invitation
(`TeamInvitationService.enforceRateLimits` : par personne qui invite, par équipe, par adresse) et les plafonds de
signalement (`FeedbackService` : `countByUserSince`, `countVisitorsSince` sur les rapports et les occurrences d'erreur).
`AuthThrottle` compte des échecs, hors sujet. Le reste à faire se réduit à ces deux services.
