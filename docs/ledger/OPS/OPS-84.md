---
id: OPS-84
title: "osm-route-details : cols, selles et sommets nommés le long d'un parcours"
status: open
group: "Parcours : générateur, itinéraire, retouche et traces"
size: "M"
kind: externe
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

**Livré dans osm-route-details 1.19.0 (api 1.18) le 2026-12-15**, image publiée et épinglée dans
`docker-compose.shared.yml` (`ORD_GENERATOR__NAMED_FEATURES` = `<ORD_GRAPH_NAME>.ordn`). Il reste à :

- construire `<nom>.ordn` sur l'extrait de la planète servi (`ord-graph-build named --pbf <extrait> --graph
  <nom>.ordg --check`, `docs/OPERATIONS.md` « Building a graph » ; France : 107 s, 0,7 Go, 43 Mo), le copier en
  0444 à côté du graphe, puis déployer la pile partagée (`scripts/deploy.sh --shared`). Sans ce fichier,
  l'option répond `named_features_unavailable`, le reste du service est inchangé ;
- vérifier `capabilities.named_features.enabled` et un appel sur le Tourmalet.

Écart avec la demande ci-dessous : `ele_dem` est lu **à la requête**, pour les seuls objets rendus, sur le terrain
du profil (IGN en `full`, Mapterhorn en `fast`), et non à l'extraction (des millions de tuiles pour la planète) ;
il se compare donc directement à `points[].ele`. Points à connaître côté backend : une station peut sortir deux
fois (relation et way, « Grand Tourmalet ») ; le haut du Ventoux porte aussi un `mountain_pass` « Mont Ventoux » ;
`on_route` est géométrique (sur une voie du graphe et à 25 m au plus de la trace).

Demande d'origine, dans osm-route-details :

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
- **Rendre aussi les lieux dont ledger `API-282` aura besoin**, pour ne pas refaire une extraction, une
  construction de la planète et une version : `place=village|town|hamlet|locality` et les stations
  (`landuse=winter_sports`, `site=piste` s'il y en a), avec leur type dans la réponse. **Rayon par type** :
  environ 300 m pour les cols, selles et sommets ; plus large pour un lieu (environ 1 km), dont le nœud est au
  centre du bourg et souvent à l'écart de la route. Le backend s'en sert au sommet (« Montée de L'Alpe d'Huez »)
  et au pied de la montée (le versant, « par Luz-Saint-Sauveur ») ; c'est lui qui filtre et choisit.
- **Altitude tirée du MNT pour chaque objet**, à l'extraction : les nœuds `place` n'ont presque jamais d'`ele`,
  les points de la BD TOPO n'en ont pas du tout. La rendre à côté de l'`ele` OSM : c'est le contrôle principal
  contre le hameau en contrebas d'un sommet qu'`API-10` avait écarté.
- **Publier et épingler** la version dans `docker-compose.yml` et la pile partagée.

Licence : la table complète des cols est une base dérivée ODbL ; elle reste dans le service et n'est jamais
exposée en bloc. Seuls des noms ponctuels en sortent, comme un résultat de géocodage, sous l'attribution
OpenStreetMap que Pédalons affiche déjà (consignes OSMF « Geocoding » et « Attribution »).

Plus tard, à juger après mesure : ajouter les cols mineurs français de la BD TOPO de l'IGN (couche
`detail_orographique`, `nature` = 'Col', 'Sommet', 'Pic' ; environ 10 000 cols, points 2D sans altitude,
précision d'environ 30 m). Il faut d'abord vérifier sa licence (Etalab 2.0 ?) et la compatibilité d'un mélange
avec une table ODbL. Exclu : cols-cyclisme.com, dont les CGU (art. 6) soumettent toute réutilisation à
l'accord de l'auteur.
