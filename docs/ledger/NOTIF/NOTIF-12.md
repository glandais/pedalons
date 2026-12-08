---
id: NOTIF-12
title: "Le mobile enregistre ses push par une API dépréciée"
status: done
e2e: none
recette: android:done ios:done
done: 2026-12-08
---

## Livré

`NOTIF-12` **Le mobile enregistre ses push par l'identifiant d'installation Firebase** — le 8 décembre 2026 (contrat `18.6.2`, description seule). firebase_messaging 17 déprécie `getToken()` et
`onTokenRefresh` au profit de `register()` et `onRegistered`, qui rendent un *Firebase Installation ID* (FID).

- **App** (`push_gateway.dart`) : `register()`, le FID retenu dès l'initialisation, 15 s d'attente au plus. FCM annonce
  l'installation à chaque lancement, même sans autorisation : `PushController` n'envoie alors rien au serveur.
- **Deux clés sans lesquelles `register()` échoue** : `firebase_messaging_installation_id_enabled`
  (`AndroidManifest.xml`) et `FirebaseMessagingInstallationIdEnabled` (`Info.plist`). Avec elles, sur iOS, `getToken()`
  n'est plus disponible : ne pas mélanger les deux API.
- **Backend** (`FcmAddress`) : l'adresse se reconnaît à sa forme, sans colonne ni champ de plus. Un FID fait 22
  caractères ; un jeton, c'est le FID de l'installation, « : » et un secret. Le message vise `fid` ou `token` selon le cas.
  Le site et les apps pas encore à jour continuent d'envoyer un jeton.
- **Transition** : l'inscription d'un FID supprime les jetons de la même installation (`deleteByTokenPrefix`, comparé par
  `left` et non `like`, un FID pouvant contenir « _ »).

Tests : `FcmMessageTest`, `PushDeviceResourceTest`, `push_test.dart`. Vu sur la pile e2e le même jour : sur un Pixel 6a
mis à jour sans désinstaller, le FID est bien le préfixe de l'ancien jeton et sa ligne remplace l'ancienne ; sur le
simulateur iPhone 17 Pro Max, un FID est enregistré.

**Vrai push reçu** le même jour, le push activé sur staging le temps de l'essai puis retiré : le rappel d'une sortie, app en
arrière-plan, est arrivé une seule fois sur le Pixel 6a et sur un iPhone 13 Pro Max. Sur le Pixel, le toucher ouvre la
sortie. App au premier plan et app tuée n'ont pas été rejouées : le message n'a pas changé, seule son adresse. Les réglages
de notifications, push actif, montrent une puce « Push » par ligne (repris de `MOB-15`).

**À ne pas oublier en publiant** : le backend 18.6.2 doit être en production **avant** la première build qui envoie des
FID. C'est lui qui retire l'ancien jeton, sans quoi chaque push arriverait deux fois.
