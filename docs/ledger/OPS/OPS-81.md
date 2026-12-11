---
id: OPS-81
title: "static-map 1.1.1 : cycling-style 1.1.1, tuiles lues dans la planète de la pile partagée"
status: open
size: "S"
kind: recette
priority: P2
verified: 2026-12-11
e2e: none
recette: prod:todo
---

## Reste à faire

`OPS-81` **static-map 1.1.1 : cycling-style 1.1.1, tuiles lues dans la planète de la pile partagée** — à déployer, staging puis production : publier static-map 1.1.1 (étiquette `v1.1.1` de son dépôt),
ajouter `VERSATILES_DIR` et `VERSATILES_FILE` au `.env` de chaque environnement, puis `scripts/deploy.sh`.
Vérifier que le service démarre avec « tiles read from /tiles/… », qu'un parcours enregistré a sa
vignette, et sa mémoire (plafond 1 Go). Sans ces clés, rien ne casse : les tuiles viennent de
`tiles.versatiles.org`, donc l'emprise des parcours sort toujours de l'hôte.

## Livré

Dans le dépôt, le 11 décembre 2026 :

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
