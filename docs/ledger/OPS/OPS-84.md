---
id: OPS-84
title: "osm-route-details : cols, selles et sommets nommés le long d'un parcours"
status: done
group: "Parcours : générateur, itinéraire, retouche et traces"
size: "M"
done: 2026-12-15
---

## Livré

`OPS-84` **osm-route-details : cols, selles et sommets nommés le long d'un parcours** (2026-12-15) — le côté moteur
de ledger `API-281` et `API-282`. Jusque-là, une montée n'avait de nom que si l'auteur du GPX avait posé un waypoint à
son sommet (`ClimbNaming`, ledger `API-10`). Le backend n'a aucune donnée OSM : la recherche se fait donc dans le
moteur, qui lit déjà le PBF de la planète, plutôt que dans une deuxième chaîne d'extraction (extrait, table PostGIS,
rafraîchissement).

- **osm-route-details 1.19.0 (api 1.18)** : option `named_features: true` de `POST /v1/route-details`. Elle rend
  `named_features[]`, un élément par passage, trié par `d_m`, avec `type` (`pass`, `saddle`, `peak`,
  `winter_sports`, `town`, `village`, `hamlet`, `locality` ; liste ouverte), `name`, `name_fr`, `ele` (OSM),
  `ele_dem`, `ele_dem_origin`, `osm_type`, `osm_id`, `wikidata`, `lat`, `lon`, `d_m`, `offset_m`, `on_way` et
  `on_route`. Le rayon dépend du type : 300 m pour le relief, 1 km pour les lieux et les stations
  (`capabilities.named_features.types[].radius_m`). Les stations sont `landuse=winter_sports` (nœud, way,
  relation) et les relations `site=piste`, ramenées au centre de leurs nœuds.
- **Le fichier** `<ORD_GRAPH_NAME>.ordn`, commun à toutes les vues, est construit par `ord-graph-build named --pbf
  <extrait> --graph <nom>.ordg --check` (procédure dans `docs/OPERATIONS.md`, « Building a graph »). Pour la
  planète servie (`planet-261116-20261119-z11`), il a été construit sur pc-fixe le 2026-12-15 : 28 min, 2,6 Go de
  mémoire, 323 Mo, 6 031 415 objets, dont 34 439 cols, 31 847 selles et 698 336 sommets. Il est copié en 0444
  à côté du graphe, et la pile partagée est redéployée le même jour : le service charge la table et annonce
  `named_features.enabled: true`. Contrôle : sur une trace grossière de Luz à La Mongie, il rend « Col du
  Tourmalet » à 34 m de la trace (`ele` 2115, `ele_dem` 2116).

Décisions à ne pas défaire, et points à connaître pour le backend :

- **`ele_dem` est lu à la requête**, pour les seuls objets rendus, sur le terrain du profil (IGN en `full`,
  Mapterhorn en `fast`), et non à l'extraction, qui aurait demandé des millions de tuiles pour la planète. Il se
  compare donc directement à `points[].ele` : c'est la donnée à opposer au haut de la montée, plutôt que `ele`.
- **La table reste dans le service.** C'est une base dérivée ODbL : seuls des noms ponctuels en sortent, comme
  un résultat de géocodage, sous l'attribution OpenStreetMap que Pédalons affiche déjà.
- **À filtrer côté backend** :
  - une station peut sortir deux fois (relation et way, « Grand Tourmalet ») ;
  - le haut du Ventoux porte aussi un `mountain_pass` « Mont Ventoux » ;
  - `on_route` est géométrique (sur une voie du graphe, à 25 m au plus de la trace) ;
  - les lieux-dits (`locality`) sont très nombreux, quelques dizaines par vallée.

Pas fait, à rouvrir dans une entrée neuve si une mesure sur de vrais parcours le justifie : les cols mineurs
français de la BD TOPO de l'IGN (couche `detail_orographique`, points 2D sans altitude). Leur licence et la
compatibilité d'un mélange avec une table ODbL restent à vérifier. Exclu : cols-cyclisme.com, dont les CGU
(art. 6) soumettent toute réutilisation à l'accord de l'auteur.
