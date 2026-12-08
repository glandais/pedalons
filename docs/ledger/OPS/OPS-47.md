---
id: OPS-47
title: "Un `robots.txt` pour `auth.pedalons.fr`"
status: done
group: "Référencement et mesure d'audience"
done: 2026-12-08
e2e: none
recette: prod:done
---

## Livré

`OPS-47` **Un `robots.txt` pour `auth.pedalons.fr`** (extrait d'`OPS-34`, 2026-12-08) — la Search
Console signalait le sous-domaine en 404, à sa racine comme à `/robots.txt`. Il sert toujours
(`strava-auth-proxy`), donc pas de retrait du DNS : son bloc du Caddyfile de l'hôte répond lui-même
`Disallow: /` à `/robots.txt`, avant le `reverse_proxy`
([`OPERATIONS.md`](../../OPERATIONS.md#access-logs)). Vérifié en production le jour même :
`curl https://auth.pedalons.fr/robots.txt` → 200. La racine reste en 404, c'est voulu. Pas de test
automatisé (configuration de l'hôte, hors dépôt).
