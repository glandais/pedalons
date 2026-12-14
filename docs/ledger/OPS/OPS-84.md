---
id: OPS-84
title: "osm-route-details : cols, selles et sommets nommés le long d'un parcours"
status: open
group: "Parcours : générateur, itinéraire, retouche et traces"
size: "M"
kind: code
priority: P2
verified: 2026-12-15
---

## Reste à faire

`OPS-84` **osm-route-details : cols, selles et sommets nommés le long d'un parcours** — le côté moteur de
ledger `API-281`. Aujourd'hui une montée n'a de nom que si l'auteur du GPX a posé un waypoint à son sommet
(`ClimbNaming`, ledger `API-10`). Les données qui la nommeraient sans lui sont déjà dans osm-route-details :
il lit le PBF de la planète, et `crates/ord-graph/src/attract.rs` extrait déjà les nœuds `mountain_pass=yes`
et `natural=peak` (`extract_objects`) pour les attracteurs, mais n'en garde que la catégorie, pas le nom.
Le backend n'a aucune donnée OSM : faire la recherche chez lui créerait une deuxième chaîne d'extraction
(extrait, table PostGIS, rafraîchissement).

À faire dans osm-route-details :

- **Extraire** à la construction du graphe les nœuds `mountain_pass=yes`, `natural=saddle`, `natural=peak`
  (et l'ancien `natural=col`, déprécié) qui portent un `name`, avec `name:fr`, `ele` (facultatif : environ
  75 % des cols l'ont), `wikidata` et l'identifiant OSM, dans un fichier propre, **commun à toutes les vues**
  (pas dans `.orda`, qui est propre à chaque vue). Signaler si le nœud est un nœud de voie du graphe : un
  `mountain_pass` est posé sur la route à son point haut, mais certains sont sur un sentier ou dessinés à
  côté, d'où aussi une recherche par rayon.
- **Rendre** sur option de `POST /v1/route-details` (par exemple `named_features: true`, api mineure) les
  objets à moins d'environ 300 m de la trace : type, nom, `ele`, identifiant OSM, `wikidata`, distance le long
  de la trace, écart à la trace, et s'il est sur une arête parcourue. Aucun appel de plus pour le backend :
  il appelle déjà ce service à l'import.
- **Publier et épingler** la version dans `docker-compose.yml` et la pile partagée.

Licence : la table complète des cols est une base dérivée ODbL ; elle reste dans le service et n'est jamais
exposée en bloc. Seuls des noms ponctuels en sortent, comme un résultat de géocodage, sous l'attribution
OpenStreetMap que Pédalons affiche déjà (consignes OSMF « Geocoding » et « Attribution »).

Plus tard, à juger après mesure : ajouter les cols mineurs français de la BD TOPO de l'IGN (couche
`detail_orographique`, `nature` = 'Col', 'Sommet', 'Pic' ; environ 10 000 cols, points 2D sans altitude,
précision d'environ 30 m). Il faut d'abord vérifier sa licence (Etalab 2.0 ?) et la compatibilité d'un mélange
avec une table ODbL. Exclu : cols-cyclisme.com, dont les CGU (art. 6) soumettent toute réutilisation à
l'accord de l'auteur.
