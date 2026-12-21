---
id: AUD-24
title: "Karoo : `SLOW_DOWN` (RFC 8628) allonge l'intervalle de connexion"
status: done
e2e: none
recette: none
done: 2026-12-21
---

## Livré

`AUD-24` **Karoo : `SLOW_DOWN` allonge l'intervalle au lieu d'arrêter la connexion** (2026-12-21, RFC 8628 §3.5) — `DeviceCodeLogin`
ajoute 5 s à son intervalle à chaque `SLOW_DOWN` et continue, le code toujours affiché ; un `interval` nul ou négatif vaut 5 s au lieu
d'interroger en boucle. Tests : `DeviceCodeLoginTest`. Le reste de l'audit : K7 sous `AUD-34`, K13 sous `AUD-32`, K10 écarté
sous `AUD-33`.
