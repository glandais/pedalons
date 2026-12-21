---
id: ISSUE-12
title: "L'app n'envoie plus de signalement depuis les appareils de test de Google Play"
status: open
size: "S"
kind: code
priority: P2
verified: 2026-12-21
---

## Reste à faire

`ISSUE-12` **L'app n'envoie plus de signalement depuis les appareils de test de Google Play** — entre le 15 et
le 20 décembre 2026, 17 signalements sans session sont arrivés dans `pedalons-feedback` (#32, #33, #35 à #49), tous
d'Android 11, en français, depuis `/connexion`, avec pour seul message un texte masqué. 12 suivent de 5 à 8 minutes un
changement de numéro de build : très probablement le robot du rapport de pré-lancement de Google Play, qui remplit les
champs et appuie sur « Signaler un problème » (`ISSUE-11`). Origine déduite, pas prouvée. Ce bruit revient à chaque
publication et consomme le quota de 20 signalements par jour que partagent tous les visiteurs d'un domaine (`ISSUE-5`).

À faire : lire le réglage système Android `firebase.test.lab` (`Settings.System`, vaut `"true"` sur les appareils de test
de Google) par un canal natif, et dans ce cas ne rien envoyer depuis la feuille « Signaler un problème »
(`mobile/lib/features/feedback/`). Décider aussi du sort des rapports automatiques d'erreur, qui peuvent y révéler un
vrai plantage. Confirmer à la publication Android suivante : plus aucun signalement de ce type.
