---
id: NOTIF-12
title: "Le mobile enregistre ses push par une API dépréciée"
status: open
kind: recette
priority: P2
e2e: none
recette: android:todo ios:todo
verified: 2026-12-08
---

## Reste à faire

`NOTIF-12` **Le mobile enregistre ses push par une API dépréciée** — codé (voir « Livré »), il reste à **recevoir un vrai
push** adressé à un FID, ce que la pile e2e ne sait pas faire (pas de compte de service FCM) :

- sur staging, en 18.6.2 ou plus, avec l'app de travail : une notification arrive une seule fois sur Android, puis sur un
  iPhone, app au premier plan, en arrière-plan et tuée. **Avant de publier une build** : `FcmClient` prend un 400
  `INVALID_ARGUMENT` pour une adresse morte et supprime l'appareil, un FID refusé viderait donc la table sans bruit ;
- le backend 18.6.2 doit être en production **avant** la build qui envoie des FID : c'est lui qui retire l'ancien jeton,
  sans quoi chaque push arriverait deux fois ;
- repris de `MOB-15` : voir les réglages de notifications avec le push actif (une puce par canal).

## Livré

Le 8 décembre 2026 (contrat `18.6.2`, description seule). firebase_messaging 17 déprécie `getToken()` et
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
