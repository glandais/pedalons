---
id: OPS-95
title: "Répéter la rotation des secrets sur staging"
status: open
size: "S"
kind: externe
priority: P2
e2e: none
verified: 2026-12-21
recette: none
---

## Reste à faire

`OPS-95` **Répéter la rotation des secrets sur staging** — la procédure d'`AUD-10`
([`OPERATIONS.md`](../../OPERATIONS.md#rotating-the-secrets), « Rotating the secrets ») n'a jamais été jouée. Elle servira le
jour d'une fuite, dans l'urgence, et une erreur sur `ENCRYPTION_KEY` coûte toutes les connexions GPS. À faire : la dérouler en
entier sur staging (`ENCRYPTION_KEY` et le rechiffrement, clés JWT, mot de passe postgres), noter les durées et corriger la
procédure.

Relevé le 2026-12-21 en relisant tout le ledger contre le code.
