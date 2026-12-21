---
id: SEC-12
title: "Jetons du Karoo hors des sauvegardes (L10) : à constater sur l'appareil"
status: open
size: "XS"
kind: recette
priority: P3
e2e: none
recette: karoo:todo
verified: 2026-12-21
---

## Reste à faire

`SEC-12` **Jetons du Karoo** (audit L10, sévérité faible) — publier une version de l'extension, puis constater sur un
Karoo que la mise à jour garde la session ouverte et que `adb shell dumpsys package fr.pedalons.karoo` ne montre plus
`ALLOW_BACKUP`.

Cette entrée portait tous les constats faibles de l'audit de septembre 2026 : L1 et L5 à L9 sont sous `SEC-20`, L12 et
L13 sous `SEC-22`, L14 sous `SEC-23`, L4 sous `SEC-24`, L3 sous `SEC-64`.

## Livré

`SEC-12` **Les jetons du Karoo ne partent plus dans une sauvegarde** (21 décembre 2026) — `allowBackup="false"` et
`res/xml/data_extraction_rules.xml` (sauvegarde en ligne et transfert d'appareil à appareil, que `allowBackup` seul ne
couvre plus depuis Android 12), comme l'app mobile. Après une remise à zéro, le Karoo s'associe de nouveau.

**Écarté : chiffrer le DataStore par une clé du Keystore.** Le fichier est déjà dans le stockage privé de l'extension,
et le jeton de rafraîchissement tourne à chaque usage (`SEC-11`) ; une clé perdue ou invalidée déconnecterait
l'appareil, parfois en pleine sortie.
