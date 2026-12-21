---
id: OPS-97
title: "Journaux de l'hôte et reliquats vérifiés, secret du proxy Strava renouvelé"
status: done
done: 2026-12-21
e2e: none
recette: prod:done
---

## Livré

`OPS-97` **Journaux de l'hôte et reliquats vérifiés, secret du proxy Strava renouvelé** (2026-12-21) — relevé en relisant
tout le ledger contre le code.

- **Filtre du journal de Caddy** : aucun jeton ni position dans les 221 lignes d'erreur écrites depuis `OPS-79`, mais
  aucune ne portait de paramètre sensible. Les lignes d'août ont montré trois paramètres oubliés, `client_secret`,
  `refresh_token` et `access_token` : ils sont ajoutés aux deux copies du filtre, sur l'hôte et dans
  [`OPERATIONS.md`](../../OPERATIONS.md#access-logs). Constaté dans le journal d'accès après rechargement ; le journal
  d'erreurs n'a pas été provoqué, sa configuration chargée porte les mêmes champs.
- **Déjà supprimés** : `data/valhalla`, le volume `pedalons-shared_osm-surface-data`, les graphes `pdl-2026-11-14`, le cache
  `tileserver_8080` entier. Aucune copie de Valhalla trouvée sur l'hôte de sauvegarde.
- **Supprimés ce jour** : `~/shared/.env.bak-pdl` et `~/shared/.env.bak-20261121-fr` ; `~/shared/.env` passe en 600.
- **Images Docker `valhalla-scripted`** (`OPS-48`) : les trois qui restaient en production sont parties avec un `prune`.
- **Volume `tribly-e2e_postgres_data`** (`OPS-53`) : absent d'optiplex, du Mac mini et du PC Linux.
- **Secret du proxy Strava renouvelé** : celui du client virtuel `90003` (brevets) était resté en clair dans journald d'août
  au 21 décembre, avec 134 `refresh_token` et quelques `access_token` ; les lignes sont purgées (`OPS-80`). Vérifié : le
  proxy refuse l'ancien secret (401) et accepte le nouveau.

Pas de test automatisé (configuration des hôtes).
