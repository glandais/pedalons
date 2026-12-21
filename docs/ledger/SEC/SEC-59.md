---
id: SEC-59
title: "L'inscription envoie un e-mail à chaque appel, sans limite par adresse"
status: done
done: 2026-12-12
size: "S"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
e2e: none
---

## Livré

`SEC-59` **L'inscription envoie un e-mail à chaque appel, sans limite par adresse** (12 décembre 2026) — contrat inchangé. `AuthService.createPendingRegistration` compte les liens de vérification récents de l'adresse sur le site, avec la fenêtre et le plafond du code OTP et du mot de passe oublié (trois par cinq minutes, mêmes propriétés). Au-delà : aucun lien, aucun e-mail, le dernier lien reste valable, et la réponse est celle d'une inscription acceptée — comme l'OTP et le mot de passe oublié, pas de 429. Il n'y a pas de compte à verrouiller à l'inscription : le comptage est sérialisé par un verrou consultatif de transaction sur le site et l'adresse (`AuthFailureRepository.lockUntilEndOfTransaction`), sans quoi des inscriptions simultanées passaient toutes sous la limite. Tests : `AuthServiceTest.register_overTheLimit_sendsNothingAndKeepsTheLastLink`, `RegisterRateLimitRaceTest` (douze inscriptions simultanées, trois e-mails). Depuis `SEC-64`, le compteur vient **avant** le contrôle d'une adresse déjà prise, qui compte et reçoit un e-mail comme une autre. Suite backend verte le 12 décembre 2026 (`./check.sh --backend-tests`).
