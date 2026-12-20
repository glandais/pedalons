---
id: OPS-76
title: "L'alerte SlowResponses compte la durée des flux SSE"
status: open
size: "S"
kind: recette
priority: P3
e2e: none
recette: prod:todo
verified: 2026-12-20
---

## Reste à faire

`OPS-76` **L'alerte SlowResponses compte la durée des flux SSE** — la règle et le panneau sont changés
(« Livré »), reste la recette en production après déploiement de la supervision : constater dans
Prometheus que `caddy_http_response_duration_seconds_bucket` existe avec l'étiquette `host` pour chaque
site, que le panneau p95 de `pedalons-overview.json` ne monte plus à 10 s quand des flux
`/api/me/changes` se ferment (au déploiement par exemple), et que `SlowResponses` ne passe plus `pending`
dans ce cas.

Constaté en production le 2026-12-20 (lecture seule, Prometheus de l'hôte) : la règle `SlowResponses` chargée lit bien
`caddy_http_response_duration_seconds_*` ; la série existe avec l'étiquette `host` pour chaque site (une vingtaine
d'hôtes) ; aucune alerte en cours hormis `Watchdog`. Sur www.pedalons.fr, le p95 maximal des trois dernières heures
est de 0,29 s sur la durée totale et de 0,25 s sur le premier octet, déploiement de 22 h compris : les deux restent
bas, donc le cas où des flux SSE faisaient monter le p95 à 10 s n'a pas pu être observé. Il reste à le voir à un
déploiement ou à une fermeture groupée de flux `/api/me/changes`.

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
