---
id: OPS-76
title: "L'alerte SlowResponses compte la durée des flux SSE"
status: open
size: "S"
kind: code
priority: P3
e2e: none
recette: prod:todo
verified: 2026-12-07
---

## Reste à faire

`OPS-76` **L'alerte SlowResponses compte la durée des flux SSE** — `SlowResponses`
(`services/monitoring/prometheus/rules/pedalons.yml`) prend le p95 de
`caddy_http_request_duration_seconds`, la durée totale d'une requête. Un flux `/api/me/changes` (`API-243`,
`OPS-74`) reste ouvert plusieurs minutes : quand le trafic est faible et que des flux se ferment, au
déploiement par exemple, le p95 du site monte à 10 s, la borne du dernier seau, sans qu'aucune page soit
lente. Vu en production le 2026-12-07 : alerte `pending`, `/api/me/changes` à 210 s en moyenne, les autres
routes du backend sous 0,1 s. Sur quatorze jours, l'alerte n'a été que `pending`, jamais `firing`, mais
elle peut partir à tort et le panneau de latence est faussé de la même façon.

Caddy n'a pas d'étiquette de chemin, la route ne peut donc pas être exclue. Lire à la place
`caddy_http_response_duration_seconds`, le délai jusqu'au premier octet, déjà collecté : le flux envoie
`:ok` tout de suite. Sur les mêmes dix minutes, son p95 était de 0,36 s. À changer dans la règle, dans ses
tests (`services/monitoring/prometheus/tests/pedalons.test.yml`, avec un cas de flux long qui n'alerte pas)
et dans le panneau p95 de `services/monitoring/grafana/dashboards/pedalons-overview.json`. Contrepartie :
un corps lent à envoyer après son premier octet ne se verrait plus.
