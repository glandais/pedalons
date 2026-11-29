---
id: SEC-54
title: "Une demande d'envoi liée au compte n'est bornée que par adresse de destination"
status: open
size: "S"
kind: code
priority: P2
e2e: none
recette: none
verified: 2026-11-29
---

## Reste à faire

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-54` | — | relu avec `SEC-41` | Faible | Une demande d'envoi liée au compte n'est bornée que par adresse de destination |

Relevé en corrigeant `SEC-41`, dans `AuthService.createEmailChangeToken`. Ajouter une borne par
compte à celle qui existe, sans retirer cette dernière. Voisin de `SEC-49` (même quota, motif
compter-puis-insérer) : à traiter ensemble.
