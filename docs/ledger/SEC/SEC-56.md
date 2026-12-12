---
id: SEC-56
title: "Le refresh token part dans le corps JSON des connexions du site, lisible par un script"
status: open
size: "S"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
kind: code
priority: P3
verified: 2026-12-12
---

## Reste à faire

`SEC-56` **Le refresh token part dans le corps JSON des connexions du site, lisible par un script** — `AuthService.createAuthResult` remplit `AuthResponse.refreshToken` pour toute connexion (mot de passe, OTP, passkey, activation, réinitialisation), alors que le site ne se sert que du cookie `HttpOnly` : le jeton de 30 jours est lisible par un script de la page. Ne le renvoyer dans le corps qu'aux clients qui le demandent (l'app, par un en-tête ou un champ de la requête), sans casser les apps installées, qui l'attendent. Les e2e du site le lisent là pour ouvrir leur session (`frontend/e2e/support/api.ts`, `storageStateOf`) : à adapter avec.
