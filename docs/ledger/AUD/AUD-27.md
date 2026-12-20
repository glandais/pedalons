---
id: AUD-27
title: "Garmin : `SLOW_DOWN` arrête l'appairage au lieu d'allonger l'intervalle ; décalages fixes dans les layouts"
status: open
kind: code
priority: P3
e2e: none
recette: garmin:todo
verified: 2026-12-20
---

## Reste à faire

| ID | Thème | Audit | Gravité | Constat |
|---|---|---|---|---|
| `AUD-27` | Garmin | G8, G9 | Important | Le backend émet `SLOW_DOWN` depuis le contrat `21.3.0` (voir « Livré »), mais le Garmin ne le connaît pas : `ApiClient.mc` ne reconnaît que `AUTHORIZATION_PENDING`, `TOKEN_EXPIRED` et `TOKEN_INVALID`, et `PedalonsApp.mc` affiche `AuthError` et arrête l'appairage sur tout autre code au lieu d'ajouter 5 s à son intervalle (RFC 8628 §3.5). Un Garmin honnête ne devrait jamais l'entendre (règle tolérante, voir plus bas) ; à vérifier dans les journaux de production (« Device code polled too fast »). Offsets fixes dans les layouts. G6 est livré sous `AUD-31` |

## Livré

Le 15 décembre 2026, côté serveur (contrat `21.3.0`) : `POST /api/device/oauth/token` répond
`400 SLOW_DOWN` (nouvelle valeur d'`ErrorCode`) à un appareil qui interroge plus vite que son
intervalle, et l'intervalle de ce code grandit de 5 s à chaque `SLOW_DOWN`, sans plafond (le code
meurt en dix minutes). L'état est en base, sur `device_codes` (`V128` : `next_poll_at`,
`poll_interval_seconds`), lu sous verrou (`findByDeviceCodeHashForUpdate`), parce que plusieurs
instances servent pendant un déploiement roulant. Seule la réponse « en attente » est soumise au
rythme : inconnu → `TOKEN_INVALID`, expiré → `TOKEN_EXPIRED`, approuvé → jetons même trop vite,
sinon `SLOW_DOWN` ou `AUTHORIZATION_PENDING`. Le premier `SLOW_DOWN` d'un code est journalisé en
`info`, les suivants en `debug`.

Décisions à ne pas défaire :

- **La règle est un GCRA avec une tolérance d'un intervalle entier** (`DeviceCode.admitPoll`), pas
  « au moins un intervalle depuis le polling précédent ». Le Garmin interroge sur un timer à cadence
  fixe, relayé par Bluetooth : deux requêtes peuvent arriver à moins de 5 s d'écart, et il arrête
  l'appairage sur tout code inconnu. La grille d'un GCRA ne dérive pas ; une boucle serrée est prise
  à son troisième polling. Après un `SLOW_DOWN`, l'échéance est placée à **deux** nouveaux
  intervalles : avec un seul, le polling suivant passait aussitôt et une boucle n'aurait entendu
  qu'un `SLOW_DOWN` sur deux.
- **`exchangeDeviceCode` est en `@Transactional(dontRollbackOn = BadRequestException.class)`** :
  sinon l'exception « en attente » annule l'écriture du rythme. Effet voulu : un code expiré est
  vraiment supprimé au premier polling qui le voit expiré, le suivant lit `TOKEN_INVALID`, que Karoo
  et Garmin traitent comme `TOKEN_EXPIRED` (`AUD-29`).
- L'intervalle annoncé reste 5 s ; aucun 429 sur `/token`.

Tests : `DeviceCodeTest` (la règle seule : boucle serrée, appareil qui attend, timer à cadence fixe
avec gigue, après `SLOW_DOWN`, longue pause) et la section « Polling pace » de
`DeviceOAuthFlowTest` (de bout en bout, le temps simulé en déplaçant `nextPollAt`) ; l'aide e2e
`pollError` (`frontend/e2e/support/device.ts`) garde le rythme d'un appareil honnête. Tests backend
à lancer par l'utilisateur.

Relu le 2026-12-20 : `garmin-app/source/ApiClient.mc` et `PedalonsApp.mc` ne connaissent toujours pas `SLOW_DOWN` ; `PedalonsApp.mc` borne l'intervalle à 5 s au minimum (`pollInterval < 5000`), ce qui couvre le cas d'un `interval` à 0. Les journaux de production n'ont pas été lus (rien de constaté sur « Device code polled too fast »). Inchangé.
