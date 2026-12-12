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

`SEC-58` **Le jeton de réinitialisation du mot de passe est cherché sans le site** — `AuthService.resetPassword` cherche le jeton par `findValidByTokenHash`, sans le site, alors que les autres liens passent par `findValidByTokenHashAndDomain`. Un lien de réinitialisation marche donc sur un autre hôte de la plateforme ; il ne change que le mot de passe de son propre compte, et la session ouverte est refusée sur cet hôte. Passer par la recherche filtrée.
