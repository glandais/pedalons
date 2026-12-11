---
id: OPS-82
title: "Durée de la CI : E2E en quatre, build Android à part, plus de run annulé sur develop"
status: open
size: "S"
kind: recette
priority: P2
e2e: none
recette: prod:todo
verified: 2026-12-11
---

## Reste à faire

`OPS-82` **Durée de la CI** — mesurer sur GitHub : un run E2E (quatre jobs, 30 à 40 min attendues), puis deux runs
de `develop` qui touchent le mobile, le second seul relisant les caches Gradle et Swift. Relever alors la taille des
caches (10 Go pour le dépôt) : si les nouveaux évincent celui de Flutter, retirer le moins utile.

## Livré

Mesures du 11 décembre 2026, avant : E2E 116 min pour un délai de 120, mobile Android 13 min dont 8 de build, iOS 9
à 12 min, backend 12 min, caches du dépôt à 10,75 Go.

- **Un push sur `develop` n'est plus annulé par le suivant.** `changes` ne compare que le push en cours : le backend
  de `4e16199fb`, annulé, n'a pas été testé par les deux runs suivants, verts. Une PR annule toujours le sien : elle
  est comparée en entier à `develop`. Ne pas revenir à un groupe par branche, même sans `cancel-in-progress` : un run
  en attente y est aussi annulé par le suivant.
- **E2E** : les images sont construites une fois, puis quatre jobs jouent chacun un quart de la suite sur leur pile.
- **Mobile** : le build Android a son propre job, en arm64 seul et avec le cache Gradle ; R8 tourne toujours, et les
  builds des stores comme `mobile-release.yml` gardent les trois architectures. Le NDK n'est pas en cache : 18 s à
  télécharger et décompresser, il ne gagnerait rien.
- **iOS** : paquets Swift en cache.
- **Backend** : un seul `mvn verify` au lieu de `verify -DskipTests` puis `test`.
- **Caches** : plus de cache TRAP de CodeQL, et une PR n'enregistre plus son magasin pnpm.
- Modifier `ci.yml` fait tourner tous ses jobs.
