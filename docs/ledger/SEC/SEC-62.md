---
id: SEC-62
title: "Le flux appareil donne les droits entiers d'un compteur à tout client qui s'y présente"
status: done
size: "S"
group: "Authentification : socle OIDC, clients déclarés, scopes, domaines d'équipe (plan du 2026-12-12)"
done: 2026-12-14
---

## Livré

`SEC-62` **Le flux appareil ne donne plus que les opérations d'appareil** (14 décembre 2026, décision du propriétaire le même jour : borner sans attendre) — `DeviceAuthService.initiateDeviceCodeFlow` accepte tout `clientId` hors `oauth:`, et la session qu'il ouvrait n'était soumise à aucun scope : une application qui se disait Karoo et obtenait la validation d'un code sur la page `/karoo` avait tout ce qu'a un compteur, et contournait les scopes d'`API-270`. `DelegatedScopeFilter` borne désormais toute session d'appareil (`CallerSession.isDevice()` : déléguée et sans scopes d'application) aux ressources du paquet `fr.pedalons.api.device` (`/api/device/**`) et aux opérations `@NoScopeRequired` (sa propre déconnexion) ; ailleurs, 403 `FORBIDDEN`, jamais 401 (un compteur prend un 401 pour « appairer de nouveau »). Relevé fait dans le code et l'historique de `karoo/` et `garmin-app/` : ni l'un ni l'autre n'a jamais appelé autre chose que `/api/device/**` ; aucun relevé en production n'a été fait. Tests : `DelegatedScopeFilterTest` (`aDeviceSessionIsKeptToTheDeviceOperations`, `aDeviceCanAlwaysEndItsOwnAccess`), suite backend verte. **À ne pas défaire** : une opération dont un compteur a besoin se range dans le paquet `api.device`, pas dans une exception du filtre ; le refus est un 403. Dit dans `backend/SECURITY.md`.
