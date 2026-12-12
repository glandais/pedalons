---
id: SEC-59
title: "L'inscription envoie un e-mail à chaque appel, sans limite par adresse"
status: open
size: "S"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
kind: code
priority: P2
e2e: none
verified: 2026-12-12
---

## Reste à faire

`SEC-59` **L'inscription envoie un e-mail à chaque appel, sans limite par adresse** — les tests sont écrits et compilent, ils n'ont pas été lancés : `cd backend && source ../scripts/dev-env.sh && mvn test -Dtest='DelegatedTokenResourceTest,AuthServiceTest,AuthTokenRepositoryTest,RegisterRateLimitRaceTest'`. Fermer l'entrée s'ils sont verts.

## Livré

`SEC-59` **L'inscription envoie un e-mail à chaque appel, sans limite par adresse** (12 décembre 2026) — contrat inchangé. `AuthService.createPendingRegistration` compte les liens de vérification récents de l'adresse sur le site, avec la fenêtre et le plafond du code OTP et du mot de passe oublié (trois par cinq minutes, mêmes propriétés). Au-delà : aucun lien, aucun e-mail, le dernier lien reste valable, et la réponse est celle d'une inscription acceptée — comme l'OTP et le mot de passe oublié, pas de 429. Il n'y a pas de compte à verrouiller à l'inscription : le comptage est sérialisé par un verrou consultatif de transaction sur le site et l'adresse (`AuthFailureRepository.lockUntilEndOfTransaction`), sans quoi des inscriptions simultanées passaient toutes sous la limite. Tests : `AuthServiceTest.register_overTheLimit_sendsNothingAndKeepsTheLastLink`, `RegisterRateLimitRaceTest` (douze inscriptions simultanées, trois e-mails). **À ne pas défaire** : le compteur vient après le contrôle `EMAIL_ALREADY_EXISTS`, inchangé (`SEC-12`).
