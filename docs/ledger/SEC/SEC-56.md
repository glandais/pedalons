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

`SEC-56` **Le refresh token part dans le corps JSON des connexions du site, lisible par un script** — `AuthService.createAuthResult` remplit `AuthResponse.refreshToken` pour toute connexion (mot de passe, OTP, passkey, activation, réinitialisation), alors que le site ne se sert que du cookie `HttpOnly` : le jeton de 30 jours est lisible par un script de la page. Les apps installées l'attendent dans le corps et ne peuvent rien demander de plus : treize versions différentes étaient actives en production le 12 décembre 2026, de `1.0.0` à `1.3.5`, sans version minimale imposée. Le critère à prendre est donc l'en-tête `Origin`, qu'un navigateur envoie sur tout `POST` et qu'une app native n'envoie pas : pas de refresh token dans le corps quand il est là. Les e2e du site le lisent là pour ouvrir leur session (`frontend/e2e/support/api.ts`, `storageStateOf`) : à adapter avec.
