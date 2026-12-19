---
id: SEC-47
title: "Un retour de connexion à un service tiers n'est pas lié au navigateur qui l'a lancé"
status: done
e2e: none
recette: browser:done android:done ios:done
done: 2026-12-20
---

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

Recette contre la prod, avec de vrais comptes :

- **9 décembre 2026** (`18.6.2`), pendant celle d'`API-63` : Hammerhead depuis `/karoo` sur le site, et
  depuis l'étape Hammerhead d'un Karoo sur iOS (app `1.3.4`), refus puis acceptation.
- **20 décembre 2026** (`21.20.0`), faite par le propriétaire, connexions suivies dans les logs : Garmin
  depuis le profil du site ; sur le site encore, un lien d'autorisation Hammerhead ouvert dans une
  fenêtre privée, qui ne connecte rien ; sur iOS, Hammerhead depuis le profil avec l'app fermée pendant
  l'autorisation ; sur Android, Wahoo depuis le profil, refus puis acceptation, et Hammerhead depuis
  `/karoo/hammerhead` avec l'app fermée. Défaut relevé au passage, sans lien avec la faille : `MOB-285`.

Les versions de l'app d'avant le correctif ne peuvent plus connecter de service GPS (retour « connexion
échouée ») ; leurs connexions existantes ne changent pas. L'app corrigée est sur l'App Store depuis la
1.3.5 (139) ; sa sortie en production sur Google Play est suivie par `MOB-64`.

À ne pas défaire :

- Une connexion lancée par l'app ne se termine jamais par le retour du navigateur, ni une connexion
  lancée sur le site par `complete` : accepter l'une par le chemin de l'autre rouvre la faille.
- Pas de ticket ni de lien intermédiaire qui poserait le cookie dans le navigateur du téléphone : il
  s'enverrait à quelqu'un d'autre comme le lien d'origine.
- Une page de confirmation a été écartée : elle repose sur la vigilance de la personne, et le nom de
  compte affiché serait choisi par l'expéditeur du lien.
