---
id: OPS-77
title: "static-map : l'image publiée ghcr.io/glandais/static-map à la place du module du dépôt"
status: open
size: "S"
kind: externe
priority: P3
e2e: none
recette: prod:done
verified: 2026-12-08
---

## Reste à faire

`OPS-77` **static-map : l'image publiée ghcr.io/glandais/static-map à la place du module du dépôt** — supprimer
à la main les anciennes images `pedalons-static-map:*` de l'hôte (14 étiquettes au 8 décembre 2026), que
`deploy.sh` ne nettoie plus. Pas avant d'être sûr de ne pas revenir en arrière : `docker service rollback`
sur static-map en a besoin.

## Livré

Codé et déployé le 8 décembre 2026, en staging puis en production (`90fb72dd3`) : `deploy.sh` a tiré l'image
et attendu static-map sous sa version, services sains, aucun rendu en échec en staging.
`MapThumbnailRendererTest` vert avec l'image publiée. Le module `static-map/` a son propre dépôt, avec son historique :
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
