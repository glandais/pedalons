---
id: LEGAL-28
title: "La politique ne parle pas des applications externes autorisées par OAuth"
status: done
size: "S"
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`LEGAL-28` **La politique parle des applications externes autorisées par OAuth** — écrit le 8 décembre 2026 dans
`privacy/privacy-policy.{fr,en}.md`, en parité. §4 (« Visibilité au sein de la plateforme ») : ce que la page
d'autorisation montre, ce que l'application peut lire et modifier, ce qui lui reste fermé (changer l'adresse e-mail,
exporter les données, supprimer le compte, autoriser une autre application : les méthodes `@MemberSessionOnly`),
l'absence de vérification de ces applications (`API-201`), le retrait depuis « Appareils et services ». §6 : accès de
90 jours sans prolongation, code d'autorisation de cinq minutes à usage unique.

À ne pas défaire : une méthode qui perd ou gagne `@MemberSessionOnly` change ce que dit ce paragraphe. Visible dans l'app
à la build suivante.
