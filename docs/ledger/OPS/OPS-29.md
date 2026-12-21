---
id: OPS-29
title: "Météo des sorties en production : ce qui reste"
status: done
size: "S"
group: "Recette du backend en conditions réelles"
e2e: web:green mobile:green
recette: browser:done android:done ios:done
done: 2026-12-21
---

## Livré

`OPS-29` **Météo des sorties en production : ce qui reste (S)** — la recette technique est
faite (V61 passée le 6 octobre 2026 sur `de205e4d`) et tient le 16 octobre : 63 cellules en
prod et 12 en staging, fraîches, toutes à `attempts = 0`. Seuls échecs dans les journaux sur
48 h : des `Open-Meteo answered 503: The service is overloaded` intermittents (6 en prod,
au moins 4 en staging), sans dommage puisque le cache reste frais. Les budgets de
staging sont réglés (constaté le 28 novembre 2026 : `OPEN_METEO_DAILY_CALL_BUDGET=1000`,
`…_HOURLY_…=400`, `…_PER_MINUTE_…=50` dans son `.env`), si bien que prod et staging, qui sortent
par la même adresse IP, restent sous les 10 000 appels par jour du plan gratuit (voir
[OPERATIONS](../../OPERATIONS.md#ride-weather-open-meteo)). Reste : **voir** la météo d'une
sortie à J+2 sur le web — sur la page de groupe refaite par `WEB-94` et `API-123` — et dans
l'app (les sorties à venir sont en visibilité `TEAM`, non vérifiables sans session).
**À trancher par le propriétaire** : l'offre gratuite d'Open-Meteo est réservée à un usage non
commercial ; si Pédalons ne s'y range pas, un plan payant ne demande que `OPEN_METEO_URL` et
`OPEN_METEO_API_KEY`. Le plan de monétisation
([`2026-10-17-monetisation.md`](../../plans/2026-10-17-monetisation.md), F12) le fixe : passer au
plan payant avant d'encaisser le premier euro.

**Vu sur le web le 29 novembre 2026** (Chrome de bureau, compte administrateur) : en production, « Test
météo » (équipe « Gaby », sortie solo du 30 novembre, J+1) affiche « Météo du parcours » mise à jour à 06:28
(températures, pluie, vent « surtout dans le dos », marge de jour, tableau heure par heure tous les 15 km) ; en
staging, « Recette 4 groupes » déplacée au 1ᵉʳ décembre (J+2) reçoit sa météo au passage suivant du
planificateur : « Météo au départ » (09:00, 5 °C, pluie 68 %, vent 17 km/h) et la ligne météo de chaque carte
de groupe. Restent l'app (Android, iOS).

**Vu dans l'app le 8 décembre 2026** (Pixel 6a et simulateur iPhone 17 Pro Max, pile e2e, vraies prévisions) : la météo d'une sortie à J+2.
**Décidé le 2026-12-21** (propriétaire) : l'offre gratuite d'Open-Meteo tant que Pédalons n'encaisse rien ; le plan payant se prend avant le
premier euro, comme le fixe le plan de monétisation (F12, `BILL-1`).
