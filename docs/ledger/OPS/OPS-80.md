---
id: OPS-80
title: "Journald borné à 14 jours sur l'hôte de production"
status: done
done: 2026-12-21
e2e: none
recette: prod:done
---

## Livré

`OPS-80` **Journald borné à 14 jours sur l'hôte de production** (2026-12-21) — le journal d'erreurs de Caddy va dans
journald, qui n'avait aucune durée et remontait au 9 juillet : ses lignes, avec l'IP, dépassaient les 14 jours promis
par la politique de confidentialité (§6). `/etc/systemd/journald.conf` porte `MaxRetentionSec=14day` et
`MaxFileSec=1day`, pour tous les services de l'hôte, et l'existant est purgé, lignes non masquées d'avant `OPS-79` et
secrets du proxy Strava (`OPS-97`) compris. Réglage reporté dans [`OPERATIONS.md`](../../OPERATIONS.md#access-logs). Pas de
test automatisé (configuration de l'hôte).

À ne pas défaire : `MaxFileSec=1day`. Journald supprime des fichiers entiers, dès que leur première ligne passe
l'échéance ; avec des fichiers d'un mois (le défaut), des lignes récentes partent avec les anciennes. C'est arrivé à la
mise en place, en connaissance de cause : les lignes du 7 au 16 décembre 2026 sont perdues.
