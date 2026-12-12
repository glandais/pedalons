---
id: SEC-58
title: "Le jeton de réinitialisation du mot de passe est cherché sans le site"
status: open
size: "XS"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
kind: code
priority: P3
e2e: none
verified: 2026-12-12
---

## Reste à faire

`SEC-58` **Le jeton de réinitialisation du mot de passe est cherché sans le site** — les tests sont écrits et compilent, ils n'ont pas été lancés : `cd backend && source ../scripts/dev-env.sh && mvn test -Dtest='DelegatedTokenResourceTest,AuthServiceTest,AuthTokenRepositoryTest,RegisterRateLimitRaceTest'`. Fermer l'entrée s'ils sont verts.

## Livré

`SEC-58` **Le jeton de réinitialisation du mot de passe est cherché sans le site** (12 décembre 2026) — contrat inchangé. `AuthService.resetPassword` cherche le jeton par `findValidByTokenHashAndDomain`, avec le site résolu, comme les autres liens ; `findValidByTokenHash`, qui n'avait plus d'appelant, est supprimé du dépôt. Un alias se résout vers son domaine parent et continue de marcher. Tests : `AuthServiceTest.resetPassword_withAnotherDomainsToken_shouldThrowTokenInvalid`, `AuthTokenRepositoryTest.findValidByTokenHashAndDomain_shouldIgnoreAnotherDomainsToken`.
