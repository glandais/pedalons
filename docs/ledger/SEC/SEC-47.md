---
id: SEC-47
title: "Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé"
status: open
kind: recette
priority: P1
e2e: none
recette: browser:todo android:todo ios:todo
verified: 2026-12-19
---

## Reste à faire

Le code est écrit. Restent le déploiement et la recette, avec un vrai compte chez un fournisseur :

- **Publier l'app en même temps que le backend.** Les versions déjà installées ne pourront plus
  connecter de service GPS (retour « connexion échouée ») ; les connexions existantes ne changent pas.
  Côté app, c'est fait sur iOS : la 1.3.5 (139), construite le 2026-12-18 avec ce correctif, est sur l'App Store ; sur
  Android elle n'est qu'en test fermé (constaté le 2026-12-19), sa sortie en production sur Google Play reste à faire.
- **Site** : connecter Garmin ou Hammerhead depuis le profil, puis Hammerhead depuis `/karoo`.
- **Android et iOS** : les deux mêmes parcours depuis l'app. Le navigateur doit rouvrir l'app, seul ou
  par le bouton « Ouvrir l'application », sur la page de départ avec le service connecté. Essayer
  aussi un refus chez le fournisseur, et l'app fermée pendant l'autorisation.

Vu le 9 décembre 2026, pendant la recette d'`API-63`, contre la prod (`18.6.2`) :

- sur le site, depuis un ordinateur, Hammerhead depuis `/karoo` ;
- sur iOS (app `1.3.4`), Hammerhead depuis l'étape « associer Hammerhead » de la connexion d'un Karoo,
  avec un refus puis une acceptation. Safari propose de rouvrir l'app, qui termine la connexion.

Restent : le site depuis le profil, iOS depuis le profil et avec l'app fermée pendant l'autorisation,
et tout Android.

## Livré

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-47` | — | Nov. V4 | À valider | Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé |

Le retour OAuth des services GPS (`GET /api/gps/callback/{service}`) ne vérifiait que le `state`, que
connaît la personne qui lance la connexion. Elle pouvait envoyer son lien d'autorisation à quelqu'un
d'autre : si cette personne acceptait, son compte Garmin, Hammerhead ou Wahoo se trouvait rattaché au
compte Pédalons de l'expéditeur.

Correctif du 7 décembre 2026 (contrat `18.1.0`, migration `V112`) :

- **Site** : `GET /api/gps/connect/{service}` pose un cookie `gps_oauth` (`HttpOnly`, `Lax`, dix
  minutes, limité au retour de ce service), dont l'empreinte est gardée avec le `state`. Le retour est
  refusé sans ce cookie, avant tout échange avec le fournisseur.
- **App** (`origin=APP`) : l'autorisation s'ouvre dans le navigateur du téléphone, qui ne partage rien
  avec l'app. Le retour n'enregistre donc rien : il affiche une page qui rouvre l'app par
  `pedalons://gps/callback` (`GpsAppReturn`). L'app (`gps_oauth_return.dart`) termine par
  `POST /api/gps/complete/{service}` avec sa session, et le backend exige le compte qui a lancé la
  connexion.

Tests : `GpsConnectBindingResourceTest` et `gps_oauth_return_test.dart`.

À ne pas défaire :

- Une connexion lancée par l'app ne se termine jamais par le retour du navigateur, ni une connexion
  lancée sur le site par `complete` : accepter l'une par le chemin de l'autre rouvre la faille.
- Pas de ticket ni de lien intermédiaire qui poserait le cookie dans le navigateur du téléphone : il
  s'enverrait à quelqu'un d'autre comme le lien d'origine.
- Une page de confirmation a été écartée : elle repose sur la vigilance de la personne, et le nom de
  compte affiché serait choisi par l'expéditeur du lien.
