---
id: SEC-58
title: "Le jeton de réinitialisation du mot de passe est cherché sans le site"
status: done
done: 2026-12-12
size: "XS"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
e2e: none
---

## Livré

`SEC-58` **Le jeton de réinitialisation du mot de passe est cherché sans le site** (12 décembre 2026) — contrat inchangé. `AuthService.resetPassword` cherche le jeton par `findValidByTokenHashAndDomain`, avec le site résolu, comme les autres liens ; `findValidByTokenHash`, qui n'avait plus d'appelant, est supprimé du dépôt. Un alias se résout vers son domaine parent et continue de marcher. Tests : `AuthServiceTest.resetPassword_withAnotherDomainsToken_shouldThrowTokenInvalid`, `AuthTokenRepositoryTest.findValidByTokenHashAndDomain_shouldIgnoreAnotherDomainsToken`. Suite backend verte le 12 décembre 2026 (`./check.sh --backend-tests`).
