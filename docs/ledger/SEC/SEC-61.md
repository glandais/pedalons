---
id: SEC-61
title: "Le cookie refresh_token peut être posé par un sous-domaine voisin : connexion forcée dans le compte d'un autre"
status: done
size: "M"
e2e: web:green
recette: prod:done phone-web:done
done: 2026-12-19
---

## Livré

Le 2026-12-19, contrat `21.20.0` (le paramètre de cookie disparaît de `refresh`, `logout` et du retour de connexion
centrale : son nom dépend de la configuration ; aucun client ne s'en servait).

Le cookie de session n'avait pas de préfixe `__Host-` : un sous-domaine voisin d'un domaine d'équipe pouvait y poser,
avec `Domain=`, une session de son propre compte et y connecter la victime (login CSRF). Il s'appelle maintenant
`__Host-refresh_token` quand `pedalons.auth.cookie.secure` est vrai (`refresh_token` sinon : développement et tests).
`RefreshTokenCookieFactory` tient les noms et l'unique règle de lecture : le nouveau nom, présent, compte seul, même
vide ou refusé ; l'ancien n'est lu qu'en son absence, et **jamais sur un domaine d'équipe** (aucun n'était en
production : rien à y migrer).

Trouvé à la relecture : `HttpHeaders.getCookies()` de RESTEasy coupe aussi l'en-tête `Cookie` sur les **virgules**. Un
cookie ordinaire `x=1,__Host-refresh_token=…`, qu'un voisin peut poser, y passait pour un cookie `__Host-`.
`__Host-central_signin` (`API-269`) avait le même défaut. Les deux se lisent maintenant dans l'en-tête brut, coupé
sur `;` seul (`RefreshTokenCookieFactory.cookieValue`).

Tests : `RefreshTokenCookieFactoryTest`, trois cas d'`AuthResourceTest` (`CrossSiteRequestFilter` sous chaque nom),
`ssrSession.test.ts`, et quatre e2e dans `central-sign-in.e2e.ts` (passage de l'ancien au nouveau, le nouveau gagne,
cookie planté et nom glissé derrière une virgule sans effet sur un domaine d'équipe).

En production le 2026-12-19, recette faite le même jour sur `www.pedalons.fr` et sur `gaby.pedalons.fr` (domaine
d'équipe), dans Chrome : le navigateur ne garde que `__Host-refresh_token` ; un faux `refresh_token`
posé sur l'hôte et, essayés sur `gaby`, le même posé pour tout `pedalons.fr` et un faux nom glissé derrière une virgule
laissent la session en place ; Chrome refuse
`__Host-refresh_token` avec `Domain=pedalons.fr` ; la déconnexion efface le cookie sur chaque site. Une session ouverte
sur un téléphone avant la mise à jour y est restée ouverte. L'ancien nom, encore lu sur le domaine principal, part avec
`SEC-63`.

À ne pas défaire :

- Jamais de `@CookieParam` ni de `getCookies()` pour lire un cookie `__Host-`.
- Jamais de repli sur l'ancien nom quand le nouveau est présent mais refusé : un voisin n'aurait qu'à attendre son
  expiration.
