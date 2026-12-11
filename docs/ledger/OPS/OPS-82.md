---
id: OPS-82
title: "Durée de la CI : E2E en quatre, build Android à part, plus de run annulé sur develop"
status: done
size: "S"
e2e: none
recette: prod:done
done: 2026-12-11
---

## Livré

`OPS-82` **Durée de la CI**, mesurée sur GitHub le 11 décembre 2026 :

| | Avant | Après |
|---|---|---|
| E2E complet | 116 min, pour un délai de 120 | 28 min |
| Backend | 12 min 24 | 9 min 19 |
| iOS | 8 à 12 min | 7 min, cache Swift rempli |
| Android, étape de build | 491 s | 158 s, cache Gradle rempli |
| Job Android | 10 à 13 min, tests compris | 5 min, plus 4 min de tests dans leur propre job |

La mesure Android est un second passage sur le même commit, le cas le plus favorable.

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
- **Place des caches** : 11,8 Go le jour même, au-dessus des 10 Go du dépôt ; les caches de PR et les caches TRAP,
  supprimés à la main, l'ont ramenée à 9,2 Go. Si le build Android ralentit, regarder d'abord si GitHub a évincé le
  cache Gradle ou Flutter.
