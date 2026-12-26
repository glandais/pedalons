---
id: MSG-4
title: "Messagerie, lot 3 : images, fichiers, GPX avec carte, partage d'un contenu"
status: open
size: "L"
group: "Messagerie interne (plan du 26 décembre 2026)"
kind: code
priority: P2
e2e: web:todo mobile:todo
verified: 2026-12-26
---

## Reste à faire

`MSG-4` **Messagerie, lot 3 : images, fichiers, GPX avec carte, partage d'un contenu** — lot 3 du [plan du 2026-12-26](../../plans/2026-12-26-messagerie.md), §8. Attend `MSG-2`.

- `message_attachments`, à part de `assets` qui impose une équipe ; droits de la conversation vérifiés à chaque téléchargement.
- GPX détecté sur son contenu et analysé par `GpxPreviewService`. **À ne pas manquer** : `GpxPreviewResource.getPreview` est `@PermitAll` et l'aperçu est purgé à 30 jours ; rattaché à un message, il suit les droits et la durée de la conversation.
- Carte avec profil : ouvrir, télécharger, envoyer au compteur, ajouter aux parcours de l'équipe, utiliser pour le groupe.
- Images réencodées, PDF, 20 Mo et 5 par message ; ni SVG, ni HTML, ni exécutable.
- Contenu Pédalons partagé en carte, avec les droits de qui lit.
