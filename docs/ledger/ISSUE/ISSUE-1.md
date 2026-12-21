---
id: ISSUE-1
title: "Piles web illisibles"
status: open
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-22
---

## Reste à faire

`ISSUE-1` **Piles web illisibles** : le bundle est minifié, et l'issue GitHub d'un crash web montre
des trames comme `nn (/assets/mantine-vendor-DGwQ-7oJ.js:1:39828)`. L'empreinte n'en garde que le nom
du chunk. Rien dans `backend/` ne symbolise une pile (`FeedbackIssueRenderer` la recopie telle quelle).

Staging et la production servent bien leurs `.map` (`FRONTEND_SOURCEMAP=true`, assumé :
`ISSUE-10`, écartée), mais **seulement ceux du build en ligne**. Au déploiement suivant, l'image est
remplacée et les anciens chunks répondent 404 avec leur `.map` : relevé le 2026-12-22 en production
sur les chunks cités par les issues 11, 16, 27 et 28 de `pedalons-feedback`. Une pile n'est donc
lisible par cette voie que jusqu'au déploiement suivant ; après, il faut reconstruire le frontend au
commit que l'issue donne dans « Version ».

Reste : symboliser côté serveur la pile au moment où elle arrive, ou au plus tard à la création de
l'issue, tant que les `.map` de son build existent. Un onglet resté ouvert sur un build précédent
envoie une pile dont les `.map` ont déjà disparu : garder la pile brute dans ce cas. L'empreinte
continue de se calculer sur la pile brute, sinon les signatures déjà connues rouvriraient des issues.
