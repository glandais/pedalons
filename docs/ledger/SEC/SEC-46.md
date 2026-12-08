---
id: SEC-46
title: "Un chemin d'envoi de trace échappe à la borne de taille posée par `SEC-6`"
status: done
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`SEC-46` **Une trace jointe à un contenu est bornée à 10 Mo : V3 de l'audit de novembre** (2026-12-08) — **confirmé** :
un GPX ou un FIT envoyé en pièce jointe (`POST /api/teams/{slug}/assets`, `ATTACHMENT`) est lu en mémoire et réécrit par
`TrackAttachmentSanitizer` (`API-49`, `API-55`), sans autre borne que les 100 Mo du corps de requête. `AssetService`
applique maintenant `GpxLimits.MAX_GPX_SIZE_BYTES`, refus `FILE_TOO_LARGE`, avant la lecture. Test :
`GpxLimitsResourceTest.attachment_oversized_isRefused`.

À ne pas défaire : le contrôle est dans le service, pas dans la ressource, parce que le type du fichier n'est connu
qu'après sa détection ; les autres pièces jointes ne sont pas concernées. La distance n'est pas bornée ici : rien n'est
rééchantillonné.
