---
id: SEC-56
title: "Le refresh token part dans le corps JSON des connexions du site, lisible par un script"
status: open
size: "S"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
kind: code
priority: P3
e2e: none
verified: 2026-12-12
---

## Reste à faire

`SEC-56` **Le refresh token part dans le corps JSON des connexions du site, lisible par un script** — les tests sont écrits et compilent, ils n'ont pas été lancés : `cd backend && source ../scripts/dev-env.sh && mvn test -Dtest='PasskeyServiceTest,AuthResourceTest,PasskeyChallengeDoubleUseRaceTest,PasskeyResourceTest'`. Fermer l'entrée s'ils sont verts.

## Livré

`SEC-56` **Le refresh token part dans le corps JSON des connexions du site, lisible par un script** (12 décembre 2026) — **contrat `19.1.0`** (la description d'`AuthResponse.refreshToken`). Quand la requête porte l'en-tête `Origin`, le corps de la réponse d'une connexion ne contient plus le refresh token ; le cookie `HttpOnly` est posé comme avant. Une seule méthode pour les cinq voies (`RefreshTokenCookieFactory.signedIn` : mot de passe, code OTP, passkey, activation du compte, réinitialisation du mot de passe). Sans `Origin`, rien ne change : l'app, les e2e Playwright, Patrol et `scripts/recette.sh` n'en envoient pas et lisent toujours le jeton dans le corps. Tests : cinq cas dans `AuthResourceTest`. **À ne pas défaire** : le critère est `Origin`, parce qu'une app déjà installée ne peut rien envoyer de plus ; `/api/auth/refresh` garde sa propre règle (par cookie, pas de jeton dans le corps ; par `X-Refresh-Token`, le nouveau jeton dans le corps) ; un client natif qui enverrait un jour `Origin` ne recevrait plus son jeton.
