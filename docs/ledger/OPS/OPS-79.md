---
id: OPS-79
title: "Journal d'erreurs de Caddy masqué, staging hors des moteurs de recherche"
status: done
done: 2026-12-08
e2e: none
recette: prod:done
---

## Livré

`OPS-79` **Journal d'erreurs de Caddy masqué, staging hors des moteurs de recherche** (2026-12-08) —
audit du Caddyfile de l'hôte, hors dépôt, documenté dans
[`OPERATIONS.md`](../../OPERATIONS.md#access-logs).

- **Journal d'erreurs** : le filtre d'`OPS-6` et d'`OPS-24` ne couvrait que le journal d'accès. Quand
  traefik ne répond pas, Caddy écrit aussi une ligne `http.log.error` vers journald, avec l'IP, l'URL
  entière et le `Referer`, `/count` compris (`log_skip` n'y agit pas). Le même filtre est posé sur
  `log default`, dans les options globales.
- **Positions du générateur de parcours** : `s` et `e` (départ et arrivée, cinq décimales) sont
  supprimés des deux journaux, ainsi que `p` et `r`, la page et la provenance de `/count`.
- **Staging** : `X-Robots-Tag: noindex, nofollow` sur ses deux domaines, dont les pages annoncent
  `index, follow` comme la production.
- **`pedalons.fr`** redirige en 308 au lieu de 302.

Vérifié en local avec la même version de Caddy (2.11.9) et un traefik éteint : ni jeton ni position
dans les deux journaux. En production, la configuration chargée est celle du fichier, et les en-têtes
et la redirection ont été constatés de l'extérieur ; les lignes de journal de production n'ont pas
été relues. Pas de test automatisé (configuration de l'hôte).

À ne pas défaire : les deux copies du filtre restent identiques, et tout nouveau paramètre porteur
d'un jeton ou d'une position s'ajoute aux deux. Une ligne `/count` en erreur garde l'IP, sans la page.
Les lignes écrites avant ce jour dans journald sont suivies par `OPS-80`.
