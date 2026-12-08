---
id: OPS-80
title: "Borner journald à 14 jours sur l'hôte de production"
status: open
size: "XS"
kind: externe
priority: P2
e2e: none
verified: 2026-12-08
---

## Reste à faire

`OPS-80` **Borner journald à 14 jours sur l'hôte de production** — le journal d'erreurs de Caddy va
dans journald, dont `journald.conf` ne fixe aucune durée : ses lignes, avec l'IP, peuvent dépasser
les 14 jours promis par la politique de confidentialité (§6), et celles d'avant le 8 décembre 2026
ne sont pas masquées (`OPS-79`). En root sur l'hôte, et pour tous les services à la fois :

1. `MaxRetentionSec=14day` dans la section `[Journal]` de `journald.conf`, puis
   `systemctl restart systemd-journald` ;
2. `journalctl --rotate && journalctl --vacuum-time=14d` pour l'existant. Les lignes non masquées
   de moins de 14 jours restent alors jusqu'à leur échéance.

Reporter ensuite le réglage dans [`OPERATIONS.md`](../../OPERATIONS.md#access-logs).
