---
id: SEC-12
title: "Voir la table des constats faibles de l'audit ; L1 et L5 à L9 sont livrés sous `SEC-20`, L12 et L13 sous…"
status: open
kind: code
priority: P3
e2e: none
recette: karoo:todo
verified: 2026-12-20
---

## Reste à faire

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-12` | — | L3, L10 | Faible | Voir la table des constats faibles de l'audit ; L1 et L5 à L9 sont livrés sous `SEC-20`, L12 et L13 sous `SEC-22`, L14 sous `SEC-23`, L4 sous `SEC-24` |

**Relu le 2026-12-20** contre le code et l'audit archivé : **L10** reste ouvert (`karoo/…/auth/AuthManager.kt` garde les
jetons dans un DataStore non chiffré, `allowBackup="true"` dans le manifeste du Karoo). **L3** (énumération des comptes) :
les parcours du code, de la réinitialisation et du changement d'adresse répondent pareil que le compte existe ou non ;
l'inscription (`AuthService.createPendingRegistration`) lève encore `EMAIL_ALREADY_EXISTS` sur une adresse connue, à
relire pour savoir si l'appelant le masque. Texte et priorité inchangés.
