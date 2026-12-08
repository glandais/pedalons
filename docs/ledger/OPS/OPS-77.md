---
id: OPS-77
title: "static-map : l'image publiée ghcr.io/glandais/static-map à la place du module du dépôt"
status: open
size: "S"
kind: recette
priority: P2
e2e: none
recette: prod:todo
verified: 2026-12-08
---

## Reste à faire

`OPS-77` **static-map : l'image publiée ghcr.io/glandais/static-map à la place du module du dépôt** — lancer
les tests backend des vignettes (`MapThumbnailRendererTest`), puis déployer staging et production : c'est
le premier déploiement où `scripts/deploy.sh` tire static-map de ghcr.io et l'attend sous sa version.
Ensuite, supprimer à la main les anciennes images `pedalons-static-map:*` de l'hôte : `deploy.sh` ne les
nettoie plus.

## Livré

Codé le 8 décembre 2026. Le module `static-map/` a son propre dépôt, avec son historique :
[glandais/static-map](https://github.com/glandais/static-map), qui porte aussi le contrat HTTP, les tests
et les styles. Le dossier a quitté celui-ci, avec son job de CI et sa construction par `build.sh`.

- `docker-compose.yml` épingle `ghcr.io/glandais/static-map:1.0.0` (publique, amd64 et arm64). Même code
  que le module retiré, aux commentaires près, et même rendu à l'octet : `MapThumbnailRenderer.VERSION`
  ne bouge pas.
- `deploy.sh` tire l'image avant de toucher à la pile ; `--rev` ne choisit plus que les builds du backend
  et du frontend.
- `StaticMapTestResource` lance la version du compose (`ContainerImages`), et la CI lance les tests
  backend quand `docker-compose.yml` change : une montée de version par Dependabot est donc testée.

À ne pas défaire :

- Une version précise, jamais `latest` : elle suit la branche `develop` de static-map.
- Une version qui change le dessin des vignettes monte `MapThumbnailRenderer.VERSION` dans le même commit.
- La palette reste générée ici : `pnpm generate-map-colors` écrit `contracts/static-map-colors.generated.ts`.
  S'il change, le reporter dans le dépôt static-map (`src/mapColors.generated.ts`), publier une version et
  l'épingler ici, sinon les vignettes gardent les anciennes couleurs.
