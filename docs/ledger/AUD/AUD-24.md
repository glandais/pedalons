---
id: AUD-24
title: "Karoo : `SLOW_DOWN` (RFC 8628) arrête la connexion au lieu d'allonger l'intervalle ; un `interval` de 0 boucle"
status: open
kind: code
priority: P3
e2e: none
recette: karoo:todo
verified: 2026-12-20
---

## Reste à faire

| ID | Thème | Audit | Gravité | Constat |
|---|---|---|---|---|
| `AUD-24` | Karoo | K9 | Important | Pas de gestion de `SLOW_DOWN` (RFC 8628 §3.5), que le backend émet depuis le contrat `21.3.0` (`AUD-27`) : `auth/DeviceCodeLogin.kt` termine la connexion en erreur sur tout code 400 autre que `AUTHORIZATION_PENDING` et `TOKEN_EXPIRED`, au lieu d'ajouter 5 s à son intervalle ; le Karoo attend après chaque réponse et ne devrait jamais l'entendre, et un `interval` de 0 interroge en boucle serrée (aucun test ne le couvre). K7 est livré sous `AUD-34`, K13 sous `AUD-32` ; K10 est écarté sous `AUD-33` |

Relu le 2026-12-20 : `karoo/app/src/main/kotlin/fr/pedalons/karoo/auth/DeviceCodeLogin.kt` ne contient toujours aucune mention de `SLOW_DOWN` ; l'intervalle est lu une fois (`code.interval * 1000`) sans garde contre 0. Le backend servi en production est 21.25.0, donc émet `SLOW_DOWN` (contrat 21.3.0). Inchangé.
