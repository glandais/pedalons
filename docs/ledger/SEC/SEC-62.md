---
id: SEC-62
title: "Le flux appareil donne les droits entiers d'un compteur à tout client qui s'y présente"
status: open
size: "S"
group: "Authentification : socle OIDC, clients déclarés, scopes, domaines d'équipe (plan du 2026-12-12)"
kind: decision
priority: P1
verified: 2026-12-14
---

## Reste à faire

`SEC-62` **Le flux appareil donne les droits entiers d'un compteur à tout client qui s'y présente** —`DeviceAuthService.initiateDeviceCodeFlow` accepte tout `clientId` hors `oauth:`, et la session de compteur qu'il ouvre n'est soumise à aucun scope (le filtre du lot 4 d'`API-270` ne s'applique qu'aux sessions `oauth:`). Une application qui se dit Karoo et obtient de la personne la validation d'un code sur la page `/karoo` a donc tout ce qu'a un compteur, sauf `@MemberSessionOnly` et l'administration : les scopes ne bornent qu'une application honnête. Décision du propriétaire (Q4 de la conception du lot 4), laissée ouverte dans le code du lot 4 (le plan : « le Karoo et le Garmin gardent leurs droits ») et dite dans `backend/SECURITY.md`. Piste : borner les sessions d'appareil à `/api/device/**`, `POST /api/auth/logout` et aux opérations `@NoScopeRequired` (seuls chemins qu'appellent aujourd'hui le Karoo et le Garmin), dans le même filtre, après avoir relevé en production, pendant une semaine, les chemins appelés par les sessions `karoo` et `garmin` (anciennes versions comprises). Où : `DeviceAuthService`, `DeviceOAuthResource`, `DelegatedScopeFilter`, `CallerSession`.
