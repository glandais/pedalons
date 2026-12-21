---
id: OPS-96
title: "Petits restes d'exploitation : relais des alertes, style des vignettes, profil iOS"
status: open
size: "S"
kind: externe
priority: P3
e2e: none
verified: 2026-12-21
recette: none
---

## Reste à faire

`OPS-96` **Petits restes d'exploitation : relais des alertes, style des vignettes, profil iOS** — trois gestes sans rapport entre eux :

- **Relais des alertes** : Alertmanager envoie par le même relais Scaleway que l'application (`OPS-22`), donc une panne du
  relais tait les alertes qui la signalent. Lui en donner un autre (`ALERT_SMTP_*`), comme le conseille `OPERATIONS.md`. À
  vérifier d'abord sur l'hôte : constat du 30 septembre 2026.
- **Style des vignettes** : static-map 1.1.1 dessine avec cycling-style 1.1.1, les cartes sont en 1.2.0 (`OPS-83`). Refaire la
  copie (`OPERATIONS.md`, « Thumbnail basemaps »), et monter `MapThumbnailRenderer.VERSION` si le dessin change.
- **Profil de développement iOS** : il expire le **21 septembre 2027** (`NOTIF-9`) ; le réémettre avant.

Relevé le 2026-12-21 en relisant tout le ledger contre le code.
