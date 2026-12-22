---
id: SEC-65
title: "Changement d'adresse e-mail : invalider tous les jetons du compte encore en attente"
status: open
size: "XS"
kind: code
priority: P2
e2e: none
verified: 2026-12-22
---

## Reste à faire

`SEC-65` **Changement d'adresse e-mail : invalider tous les jetons du compte encore en attente** (relevé le 2026-12-22, relecture du
code) — la confirmation d'un changement d'adresse n'invalide pas tous les jetons à usage unique du compte. Complément de `SEC-41`.
Le détail est gardé hors du dépôt, public, jusqu'à la correction.

Correctif et tests dans `AuthService` et `AuthResourceTest`.
