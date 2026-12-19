---
id: SEC-61
title: "Le cookie refresh_token peut être posé par un sous-domaine voisin : connexion forcée dans le compte d'un autre"
status: open
size: "M"
kind: code
priority: P2
verified: 2026-12-19
---

## Reste à faire

`SEC-61` **Le cookie refresh_token peut être posé par un sous-domaine voisin : connexion forcée dans le compte d'un autre** — le cookie `refresh_token` n'a pas de préfixe `__Host-`. Un sous-domaine voisin d'un domaine d'équipe (hébergé par un tiers chez le club, ou un autre alias du même nom de domaine) peut y poser, avec `Domain=<nom du club>`, le jeton d'une session que l'attaquant a ouverte sur cet alias : la victime est alors connectée dans le compte de l'attaquant (login CSRF). Défaut antérieur au lot 3 du plan d'authentification, de même nature que celui que `__Host-central_signin` ferme pour le cookie de liaison (`API-269`), que le lot rend plus probable (les alias sont des noms tenus par des tiers). Sur le domaine principal, les sous-domaines sont tous tenus par la plateforme. Relu le 2026-12-19 : le cookie s'appelle toujours `refresh_token` (`RefreshTokenCookieFactory.REFRESH_TOKEN_COOKIE`, `PedalonsQueryContext`) ; c'est désormais le **seul** prérequis ouvert du premier alias (la forme cible des jetons est acquise, `API-273`). À livrer **avant le premier alias de production** (`docs/OPERATIONS.md` « Team domains (aliases) », prérequis). Où : `RefreshTokenCookieFactory`, `CrossSiteRequestFilter`, `PedalonsQueryContext.getUserFromRefreshTokenCookie`, `AuthResource` (`@CookieParam`), `frontend/server.js` et le rendu serveur. Le nom `__Host-refresh_token` exige `Secure`, `Path=/` et aucun `Domain` ; il se lit sous les deux noms pendant 30 jours (la vie d'une session) et un déploiement progressif, puis l'ancien nom disparaît ; à recetter (mise à jour pendant une session ouverte, e2e `AUTH_COOKIE_SECURE`).
