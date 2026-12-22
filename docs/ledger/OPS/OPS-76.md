---
id: OPS-76
title: "L'alerte SlowResponses compte la durée des flux SSE"
status: done
size: "S"
e2e: none
done: 2026-12-22
recette: prod:done
---

## Livré

Le 2026-12-19, `SlowResponses` (`services/monitoring/prometheus/rules/pedalons.yml`) et le panneau p95 de
`services/monitoring/grafana/dashboards/pedalons-overview.json` lisent `caddy_http_response_duration_seconds`,
le délai jusqu'au premier octet, au lieu de `caddy_http_request_duration_seconds`, la durée totale. Constat
d'origine : un flux `/api/me/changes` (`API-243`, `OPS-74`) reste ouvert plusieurs minutes ; quand le trafic
était faible et que des flux se fermaient, le p95 du site montait à 10 s, la borne du dernier seau, sans
qu'aucune page soit lente (vu en production le 2026-12-07 : alerte `pending`, `/api/me/changes` à 210 s en
moyenne, p95 du premier octet à 0,36 s sur les mêmes dix minutes). Caddy n'a pas d'étiquette de chemin, la
route ne pouvait pas être exclue ; le flux envoie `:ok` tout de suite.

Test : `services/monitoring/prometheus/tests/pedalons.test.yml` (`promtool test rules`), avec un hôte à flux
longs, durée totale au-delà de 5 s et premier octet immédiat, qui n'alerte pas (il alertait avec l'ancienne
règle). À ne pas défaire : relire la durée totale ferait de nouveau compter les flux SSE. Contrepartie
acceptée : un corps lent à envoyer après son premier octet ne se voit plus. Les règles et panneaux de taux
d'erreurs et de débit lisent toujours `caddy_http_request_duration_seconds_count`, ce qui est juste : ils
comptent des requêtes, pas leur durée.

**Vu en production le 2026-12-22** (lecture seule, trois jours de Prometheus) : la règle et le panneau lisent
`caddy_http_response_duration_seconds_bucket`, avec l'étiquette `host` pour chaque site. Le cas d'origine s'est reproduit : le p95 de
la durée totale est monté à 10 s sur www (le 19) et sur staging (les 20 et 21), pendant que celui du premier octet restait sous
0,82 s et 2,37 s. `SlowResponses` n'est passée `pending` pour aucun des deux dans ces moments-là.
