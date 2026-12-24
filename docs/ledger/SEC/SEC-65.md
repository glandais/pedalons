---
id: SEC-65
title: "Changement d'adresse e-mail : invalider tous les jetons du compte encore en attente"
status: done
size: "XS"
e2e: none
done: 2026-12-24
---

## Livré

`SEC-65` **Changement d'adresse e-mail : invalider tous les jetons du compte encore en attente** — la confirmation d'un changement d'adresse invalide, sous le verrou du compte, les jetons à usage unique `PASSWORD_RESET` et `OTP`.
En défense, `resetPassword` et `verifyOtp` refusent (`TOKEN_INVALID`) un jeton dont l'adresse n'est plus celle du compte. Tests dans `AuthResourceTest`.
