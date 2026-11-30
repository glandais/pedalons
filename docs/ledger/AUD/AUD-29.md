---
id: AUD-29
title: "Le polling du device flow s'arrête à la **première erreur réseau** : toute erreur qui n'est ni « en attente »…"
status: open
kind: recette
priority: P1
e2e: none
recette: karoo:todo garmin:todo
verified: 2026-11-30
---

## Reste à faire

| ID | Thème | Audit | Gravité | Constat |
|---|---|---|---|---|
| `AUD-29` | Appareils | §9.2 | — | Code livré (voir « Livré ») ; reste à le voir sur un vrai Karoo et un vrai Edge : afficher le code, couper le réseau (ou le Bluetooth du téléphone pour l'Edge) une minute, le rétablir, puis approuver l'appairage — la connexion doit aboutir sans nouveau code |

## Livré

Le polling du device flow ne s'arrête plus à la première erreur passagère, ni sur Karoo ni sur
Garmin. Une absence de réponse (réseau, Bluetooth du téléphone, délai dépassé, réponse
illisible), un 5xx, un 429 ou un 408 laissent le code affiché, et le polling reprend au tick
suivant jusqu'à l'expiration du code. `TOKEN_INVALID` est lu comme `TOKEN_EXPIRED` : le backend
supprime le code dès qu'il délivre les jetons, donc une réponse perdue suivie d'un nouvel essai
mène à l'écran « code expiré » plutôt qu'à une erreur. Seul un autre refus du serveur (4xx)
arrête le flow sur une erreur.

- Karoo : `DevicePoll.Unavailable` (`DeviceAuthRepository.poll`), que `DeviceCodeLogin.run`
  traite comme `Pending`. Tests : `DeviceCodeLoginTest` (`aNetworkErrorOrAServerError_*`,
  `aNetworkErrorUntilTheEnd_*`, `aCodeAlreadyGone_isExpired`) et
  `AuthActivityTest.serverErrorWhilePolling_isRetried_thenSignsIn`, qui remplace le test qui
  figeait l'arrêt.
- Garmin : `ApiClient.onPollTokenResponse` marque `transient` (code négatif, 5xx, 429, 408),
  et `PedalonsApp.onPollResponse` ne s'arrête pas dessus. Une requête de polling à la fois
  (`_pollInFlight`), pour qu'une réponse lente n'empile pas les requêtes. Pas de test unitaire :
  le flow vit dans l'app, compilé pour l'Edge 1040.

Reprise d'un flow interrompu : **écartée, le stockage est retiré.** Garmin enregistrait le
`device_code` (`AuthManager.saveDeviceCode`) sans jamais le relire. Le code vit désormais en
mémoire, le temps de l'écran de connexion, comme sur le Karoo. Les clés laissées par une version
précédente sont effacées au démarrage du flow (`AuthManager.clearDeviceCode`). Pourquoi pas la
reprise : un code dure dix minutes, et l'écran qui le montre ne se quitte qu'en fermant l'app.
En demander un nouveau coûte un geste, alors que reprendre demanderait de stocker aussi l'URL du
QR code et de rejouer l'expiration.
