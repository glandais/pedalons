---
id: SEC-63
title: "Ne plus lire l'ancien cookie refresh_token, trente jours après la mise en production de SEC-61"
status: open
size: "XS"
kind: code
priority: P2
verified: 2026-12-19
---

## Reste à faire

`SEC-63` **Ne plus lire l'ancien cookie `refresh_token`** — depuis `SEC-61` la session du site est dans
`__Host-refresh_token`, mais le domaine principal lit encore l'ancien nom quand le nouveau manque, le temps qu'une
session (30 jours) ouverte avant la bascule soit renouvelée. Tant que cette lecture existe, un sous-domaine du domaine
principal peut encore y poser une session à la place d'une personne sans session ; tous sont tenus par la plateforme. Un
domaine d'équipe ne lit jamais l'ancien nom.

**Pas avant trente jours après la mise en production de `SEC-61`** (date à noter ici au déploiement) : plus tôt, les
personnes qui ne sont pas revenues depuis seraient déconnectées. À retirer :

- `RefreshTokenCookieFactory.select` et `oldNameAllowed`, avec l'injection de `DomainResolver` ; `carriesAny` ne garde
  que le nom courant (`CrossSiteRequestFilter`). `issue` et `revoke` peuvent encore effacer l'ancien nom.
- rien à retirer au rendu serveur : `SESSION_COOKIE_NAMES` (`frontend/src/lib/ssrSession.ts`) garde le nom sans préfixe,
  celui du développement ; seul son commentaire est à revoir.
- le test e2e « a browser holding only the old cookie on the main host stays signed in… » (`central-sign-in.e2e.ts`), à
  inverser : plus personne n'est connecté par ce cookie.
- les mentions des trente jours dans `backend/SECURITY.md` et `frontend/docs/SSR.md`.
