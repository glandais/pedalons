---
id: OPS-81
title: "static-map 1.1.1 : cycling-style 1.1.1, tuiles lues dans la planète de la pile partagée"
status: done
done: 2026-12-11
size: "S"
e2e: none
recette: prod:done
---

## Livré

`OPS-81` **static-map 1.1.1 : cycling-style 1.1.1, tuiles lues dans la planète de la pile partagée** — en staging et en production
depuis le 11 décembre 2026 (`VERSATILES_DIR` et `VERSATILES_FILE` dans le `.env` de chaque environnement). Vignette d'un parcours vue en
production le même jour ; le service y prend 165 Mo sur 1 Go.

- Les cartes du site et de l'app suivent cycling-style par `@1` ; jsDelivr a été purgé, les documents
  sans langue, `fr` et `en` répondent tous 1.1.1. La copie des vignettes passe de 1.0.1 à 1.1.1.
- `MapThumbnailRenderer.VERSION` ne bouge pas, exprès : sur 72 rendus comparés (6 lieux, de 2 à 250 km,
  clair et sombre), au plus 0,4 % des pixels changent, et presque rien au-delà de 15 km. Redessiner le parc
  aurait coûté plusieurs Go aux sauvegardes. Un petit parcours en ville, lui, se dessine environ cinq fois
  plus vite (les icônes ne sont plus en SDF).
- static-map lit la planète d'osm-route-details directement dans le fichier, en lecture seule, et non
  par le service `versatiles` : `TILES_FILE` n'accepte qu'un fichier. `deploy.sh` refuse un fichier absent.
- Les tests backend lisent `backend/src/test/tiles/nantes.versatiles` (Git LFS, 21 Mo, refait par
  `scripts/test-tiles.sh`) : plus de tuile demandée à Internet pour les GPX de `src/test/resources`. Les traces que les tests
  dessinent sont toutes dans son cadre ; celles écrites en Java près de Lyon, dans les Alpes et à Sydney y ont
  été déplacées. La pile e2e garde les tuiles du réseau.
