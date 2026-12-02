# Vignettes de carte rendues par versatiles (service static-map)

Écrit le 1er décembre 2026. **État : lot 0 fait (§2), décisions prises (§8), lots 1 et 2 codés le 1er décembre 2026 (module `static-map/`, backend), tests du service et suite backend verts ; déployés en staging et en prod le 1er décembre 2026 ; lots 3 et 4 finis le même jour (parc redessiné, recette en prod, tileserver-gl retiré). Exécuté, archivé le 1er décembre 2026.** Ledger `OPS-72` (le
service), `API-238` (le backend et le redessin du parc), `OPS-73` (retrait de tileserver-gl).

Marques : **(lu)** relu dans le code le 1er décembre 2026 ; **(mesuré)** constaté au banc du §2 ;
**(supposé)** à vérifier au lot 0 ; **[tranché]** décidé par le propriétaire le 1er décembre 2026
(§8) ; **[proposé]** choix par défaut de ce plan, que le propriétaire peut changer sans bloquer les
lots.

---

## 1. En une page

- Aujourd'hui, toutes les vignettes (parcours, sortie, voyage, aperçu GPX) passent par
  `MapThumbnailRenderer.render(File, List<Path>, style, colors)` **(lu)** : vcyclist
  `TileMapProducer` assemble des tuiles raster 256 px que **tileserver-gl** (pile partagée,
  ≈ 1,8 Go résidents) calcule depuis les tuiles vectorielles de VersaTiles, puis trace le parcours en
  Java2D (5 px, alpha 0,6, sans liseré, couleurs codées en dur dans `ThumbnailService` et
  `GpxProcessingService`).
- On remplace ce couple par **static-map**, un petit service Node qui rend le même style
  `cycling-road(-dark)` avec [`@versatiles/png-renderer`](https://github.com/versatiles-org/versatiles-svg-renderer),
  le tracé ajouté au style en couche GeoJSON.
- Le backend lui envoie la géométrie et un rôle de palette ; static-map choisit les couleurs dans
  `contracts/map-colors.yaml` (BRAND-12), cadre au zoom fractionnaire et rend un PNG, **entier ou pas
  du tout**.
- Gains : 3 fois plus rapide, 5 fois moins de mémoire, tracé enfin à la charte (liseré, palette par
  ton), cadrage qui remplit la vignette, une pièce de moins à exploiter (le cache disque de tuiles
  de vcyclist).
- Coût : un module Node de plus dans le dépôt, une bibliothèque jeune à figer, le parc à redessiner
  (`MapThumbnailRenderer.VERSION` 3, ≈ 4 400 entités en prod, d'après `OPS-71`).

## 2. Évaluation (lot 0, fait le 1er décembre 2026)

Banc dans `tools/static-map-eval/` (`bench.mjs`, `throughput.mjs`, README), sur les 4 GPX de
`backend/src/test/resources`, en clair et en sombre. « Avant » reproduit vcyclist à l'identique
(`MapImage.ofSize`, marge 0,1, zoom entier, tileserver-gl 5.7.0) ; « après » est versatiles 2.9.1 au
même centre et au même zoom (zoom − 1, convention MapLibre). Synthèse et planches côte à côte :
artefact « Vignettes versatiles vs tileserver » (privé, https://claude.ai/artifact/YGsyoqh37XfaHcDCBUZqxH).

| (mesuré) | tileserver-gl + vcyclist | versatiles |
|---|---|---|
| Vignette sans cache (médiane, 8 cas) | 1,2 s (0,8 à 2,1 s) | 0,42 s (0,3 à 0,65 s) |
| Vignette, tuiles en cache (médiane) | 0,72 s | 0,23 s |
| Renderer partagé, 30 traces en France | — | 324 ms par vignette, p95 564 ms ; ×2 : 402 ms |
| 4 rendus en parallèle | — | 233 ms par vignette, p95 1,6 s (un seul fil) |
| Mémoire | 1,05 à 2,1 Go | ≈ 360 Mo (540 Mo à 4 en parallèle) |
| Pixels du fond qui diffèrent | — | 4 à 17 % |

- **Fidélité** : couleurs, couches, sprites `base` + `cyclo` et libellés concordent. L'écart vient
  de l'anticrénelage, de routes un peu plus fines chez versatiles et des plus petites taches de
  végétation. Le style n'utilise que `background`, `fill`, `line` et `symbol`, tous pris en
  charge, sans aucun avertissement.
- **tileserver-gl n'est pas fiable** : pendant le banc, il s'est bloqué cinq fois (« renderer is
  hung », 503 après 30 s) quand le chargement du sprite `cyclo` sur GitHub Pages échouait par
  moments.
- **versatiles ne refuse jamais un rendu incomplet** (mesuré, script de test du 1er décembre) : une
  tuile en 503 ou en erreur réseau donne un trou blanc, un sprite en 503 un rendu sans icônes **sans
  aucun avertissement**, des glyphes en 503 des libellés en police système (avec avertissement).
  C'est l'opposé de la règle actuelle, « une vignette est une carte entière ou rien »
  (`MissingTilePolicy.FAIL`, `MapThumbnailRendererTest`). static-map doit donc l'imposer lui-même
  (§4.3).

Vérifié ensuite au lot 0, le 1er décembre 2026 (scripts `lot0.mjs` et `mem.mjs` du banc) :

- **Tuile vide** (mesuré) : `tiles.versatiles.org` répond `200` avec une tuile de quelques dizaines
  d'octets en pleine mer ; seul un zoom au-delà de 14 répond `404`, et le renderer ne le demande
  jamais : à 16,5 il agrandit les tuiles de 14. Rendus en pleine mer, sur la côte de Brest, en
  sur-zoom et du monde entier, clair et sombre : 32 requêtes, toutes en `200`. La règle du §4.3
  peut donc refuser **tout** statut hors 2xx, sans exception pour le vide.
- **Tracé tireté** (mesuré) : `line-dasharray` `[2, 1.5]` se dessine sur son liseré, clair et
  sombre, sans avertissement.
- **Mémoire** (mesuré) : un renderer gardé **retient de la mémoire sans plafond visible**. Sur
  1 500 rendus d'affilée (`tileCacheSize: 64`, qui compte en **octets** : en fait sans cache de tuiles), le tas JS passe de 39 à 73 Mo et le RSS de 490 à
  790 Mo (683 Mo avec `MALLOC_ARENA_MAX=2`). Le rattrapage du parc (≈ 8 800 rendus) dépasserait le
  gigaoctet. **Recréer le renderer tous les 250 rendus** suffit : tas stable à 20 Mo, RSS entre 475
  et 525 Mo sur 1 500 rendus. La mémoire est retenue par l'instance (ses caches), pas par le module.
  Le service applique donc ce recyclage (§4.5).
  Signalé en amont (versatiles-svg-renderer#70, le cache des contours de glyphes tracés à zoom
  fractionnaire) et corrigé en 2.10.0 : même mesure sans recyclage, `tileCacheSize` à 64 Mio, le
  tas reste entre 38 et 42 Mo sur 1 500 rendus (39 → 73 Mo en 2.9.1), et le rendu est identique à
  l'octet près sur 12 vues claires et sombres. Le recyclage reste, par prudence. La 2.10.0 rapporte
  aussi les tuiles et sprites manquants par `onWarning` et offre une option `strict` (#71) ;
  `guardedFetch` reste, car il refuse aussi les 404/204 que `strict` tolère.

## 3. Où vit le service

**[tranché] Un service par environnement, dans `docker-compose.yml`**, construit par `build.sh`
comme le backend et le frontend (`pedalons-static-map:${ENV_NAME}-<sha12>`), et non dans la pile
partagée comme tileserver-gl :

- le style et la palette voyagent avec le commit : changer le fond, c'est un déploiement, sans la
  danse actuelle (nouveaux ids de style, anciens ids gardés pour le backend précédent, pile partagée
  d'abord, `docker service update --force`, purge de `data/cache`, `OPERATIONS.md` « Thumbnail
  basemaps ») ;
- le déploiement roulant start-first marche tel quel : le nouveau backend parle au nouveau
  static-map, l'ancien à tileserver-gl, qui reste en place jusqu'à `OPS-73` ;
- 2 × 360 Mo (staging et prod) restent bien en dessous des 1,8 Go de tileserver-gl ;
- la pile e2e en a un à elle, au lieu d'emprunter le tileserver du poste (`docker-compose.e2e.yml`).

Module `static-map/` à la racine : TypeScript, `pnpm`, image `node:24-slim` (glibc, pour le binaire
précompilé de `@napi-rs/canvas`), version de `@versatiles/png-renderer` figée exactement (pas de `^`).
Les styles quittent `data/tileserver/styles/` pour `static-map/styles/` et entrent dans l'image :
plus de volume monté. Le module rejoint `format.sh` (Prettier), la table des modules du
`CLAUDE.md` racine et reçoit son propre `CLAUDE.md`.

## 4. Le service

### 4.1 Contrat (interne, hors OpenAPI public)

`POST /v1/render`, corps JSON :

```json
{
  "tone": "light",
  "palette": "track",
  "width": 512,
  "height": 512,
  "scale": 1,
  "margin": 0.1,
  "tracks": [[[-1.55, 47.21], [-1.54, 47.2]]]
}
```

- `tone` : `light` ou `dark`, choisit le style et le jeu de couleurs.
- `palette` : `track` (un parcours, toutes ses traces de la même couleur) ou `multiTrack` (une
  couleur par trace, dans l'ordre).
- `tracks` : liste de polylignes `[lon, lat]`.
- Réponses : `200 image/png` ; `422` corps invalide ; `502` rendu incomplet (§4.3), avec l'URL
  fautive dans le corps ; `503` file d'attente pleine (§4.5).
- `GET /health` pour le healthcheck de l'image.

Le backend n'envoie plus de couleur : il dit quel rôle de la palette s'applique.

### 4.2 Cadrage

Même marge qu'aujourd'hui (10 % de l'emprise, la plus grande des deux dimensions), mais **zoom
fractionnaire** : `zoom = log2(taille / emprise) − 1` au lieu du zoom entier le plus profond qui
contient l'emprise. La vignette est remplie au lieu de l'être à moitié dans le pire cas. Zoom
plafonné à 15 (tuiles vectorielles jusqu'à 14) pour une trace très courte. Simplification
Douglas-Peucker à 0,5 px au zoom retenu avant de bâtir la couche : un parcours de 50 000 points ne
coûte pas plus qu'un de 2 000.

### 4.3 Une carte entière ou rien

static-map passe à `PNGMapRenderer` son propre `fetch`, qui note tout échec : statut hors 2xx (sauf
le vide du §2), erreur réseau, délai dépassé. Après le rendu, si la liste n'est pas vide, la réponse
est `502` et aucun PNG ne sort. Couvre les tuiles, le sprite (les deux, `base` et `cyclo`), les
glyphes. Le backend garde sa règle : une vignette qui échoue est absente, jamais fausse.

### 4.4 Le tracé

**Écart au premier jet, décidé au codage** : le tracé est dessiné sur le canvas que rend
`renderCanvas` (positions par `project()`, API 2D), et non en couches GeoJSON ajoutées au style. Le
style d'un `PNGMapRenderer` est figé à sa construction : un tracé dans le style imposerait un
renderer par requête et perdrait le cache de tuiles, le sprite et les glyphes (§4.5). Conséquence
acceptée : le tracé passe au-dessus des libellés, comme une couche de fin de style.

Règles du dessin, celles de `TraceLayers` au web :

- liseré puis trait, géométrie de `stroke.track` (6 px + 2 px de liseré de chaque côté), couleur
  `casing` du ton ;
- `track` : la couleur `roles.track` du ton ; `multiTrack` : `sets.multiTrack` dans l'ordre, puis en
  boucle **tireté** (`stroke.trackMuted.dash`), comme sur les cartes ;
- bouts et jonctions arrondis, bouts plats pour le tireté.

Les couleurs viennent de `contracts/map-colors.yaml` : `scripts/generate-map-colors.mjs` produit en
plus `static-map/src/mapColors.generated.ts`, vérifié par la CI comme les deux autres. Jamais une
couleur écrite à la main dans le service.

**[tranché]** Changement visible assumé : la vignette d'un parcours passe du rouge `#ff0000` au bleu
`#3b5bdb` (clair) / jaune `#ffd43b` (sombre) de la carte, et celle d'une sortie à plusieurs
parcours prend les couleurs `multiTrack` de la carte de la sortie.

### 4.5 Concurrence et cache

- Un `PNGMapRenderer` par ton, créé au démarrage, qui garde les tuiles et le sprite en mémoire
  (`tileCacheSize` à 64 Mio : l'option compte en octets), **recréé tous les 250 rendus** : un renderer gardé retient de la mémoire
  sans plafond (§2). Le recyclage ne coûte que le rechargement du style, du sprite et de quelques
  tuiles. `MALLOC_ARENA_MAX=2` dans l'image, et une limite mémoire du conteneur à 1 Go. La mémoire
  du lot 0 a été mesurée sans cache de tuiles : compter jusqu'à 64 Mo de plus, à remesurer au lot 3.
- Après un `502`, le renderer du ton est recréé, pour ne garder en cache ni un sprite ni des glyphes
  ratés. Un rendu qui chevauche l'échec d'un autre rendu du même ton échoue aussi : la bibliothèque
  partage les requêtes en vol, et le rattrapage réessaie.
- **[proposé]** deux rendus à la fois au plus, file de 8 au-delà, `503` ensuite. Le parallélisme ne
  rapporte que 30 % (§2) ; le rattrapage du backend est séquentiel (`ThumbnailBackfill`, toutes les
  minutes, `SKIP`) **(lu)**.
- **[tranché]** Pas de cache disque au lot 1 : tileserver-gl n'en a pas non plus pour les tuiles vectorielles.
  Un cache disque avec durée de vie (volume nommé) reste possible plus tard, si
  `tiles.versatiles.org` le demande.

## 5. Le backend (`API-238`)

- `MapThumbnailRenderer.render(File, List<Path>, Tone, Palette)` appelle static-map par un client
  REST Quarkus (`static-map.url`, variable `STATIC_MAP_URL`, défaut `http://static-map:8080`),
  délai 30 s. Une réponse autre que 200 lève `IOException` : les appelants traitent déjà l'échec
  (`generateThumbnail`, `generateThumbnailPair`, `renderLightThumbnail`, `generateThumbnailAsset`).
- Les constantes `LIGHT_STYLE` / `DARK_STYLE` deviennent un `Tone` ; `ROUTE_COLORS`,
  `ROUTE_TRACK_COLORS` et le `List.of(Color.RED)` de `GpxProcessingService` deviennent `Palette.TRACK`
  (parcours, aperçu GPX) et `Palette.MULTI_TRACK` (sortie, voyage).
- `MapThumbnailRenderer.VERSION` passe à 3, avec la migration qui recrée l'index partiel
  `team_entities_thumbnail_behind` (il inline la version, cf. `OPS-71`). Le rattrapage redessine le
  parc.
- Retirés : le producteur `TileMapProducer` de `VcyclistProducer`, `tileserver.url`, la dépendance
  `vcyclist-map` si plus rien ne l'importe, et `data/cache/tileserver_8080` dans chaque
  environnement.
- Tests : `TileserverTestResource` devient `StaticMapTestResource` (Testcontainers, image construite
  depuis `static-map/Dockerfile`) ; `MapThumbnailRendererTest` garde son cas « une erreur fait
  échouer le rendu, pas une image noire », plus un cas `502` ; `ThumbnailBackfillTest` et
  `AdminThumbnailResourceTest` inchangés sur le fond. Le test réseau de `GpxPreviewDepartureResourceTest`
  (tuiles de Tokyo, 15 à 30 s) doit tomber à moins de 2 s.

## 6. Lots

| Lot | Contenu | Entrée |
|---|---|---|
| 0 | Évaluation et vérifications (fait le 1er décembre 2026, §2) | `OPS-72` |
| 1 | Module `static-map/` : contrat §4.1, cadrage, règle « tout ou rien », tracé, palette générée, tests unitaires (cadrage, palette, 502 sur tuile/sprite/glyphe manquant), Dockerfile, `build.sh`, `docker-compose.yml`, `docker-compose.local.yml`, `format.sh`, CI | `OPS-72` |
| 2 | Backend §5, `VERSION` 3, migration, tests | `API-238` |
| 3 | Déploiement staging puis prod ; rattrapage suivi jusqu'au bout (≈ 4 400 entités × 2 rendus ; le rattrapage est plafonné à 300 entités par heure et par backend, `pedalons.thumbnails.backfill.per-hour`, soit ≈ 15 h, sauf à relever ce plafond pour l'occasion) ; recette en prod sur une sortie à plusieurs parcours et un parcours, clair et sombre | `API-238` |
| 4 | tileserver-gl retiré de `docker-compose.shared.yml`, `data/tileserver/` supprimé, `OPERATIONS.md` « Thumbnail basemaps » réécrit pour static-map (changer de style = remplacer `static-map/styles/` + `VERSION`) | `OPS-73` |

Les lots 1 et 2 vont ensemble dans un même déploiement : le backend du lot 2 ne sait plus parler à
tileserver-gl.

## 7. Risques

- **Bibliothèque jeune** (2.x, une personne la maintient, versions fréquentes) : version figée, mise
  à jour consciente avec un passage du banc `tools/static-map-eval/`, et `VERSION` montée si le
  rendu change.
- **Dépendance réseau inchangée** : `tiles.versatiles.org`, glyphes et sprite VersaTiles, sprite
  `cyclo` sur GitHub Pages. La règle du §4.3 la rend visible (502, vignette absente puis
  rattrapée) au lieu d'une vignette trouée.
- **Écart de rendu** avec les clients : les routes plus fines peuvent se voir en vignette. Accepté au
  vu des planches du §2 ; à revoir à la recette du lot 3.
- **Native** : `@napi-rs/canvas` a besoin de son binaire de plateforme. On installe les dépendances
  dans l'image (`pnpm install --frozen-lockfile`), jamais un `node_modules` copié.

## 8. Décisions du propriétaire (1er décembre 2026)

1. **Un static-map par environnement** (staging, prod, e2e), dans `docker-compose.yml`, et non dans
   la pile partagée (§3).
2. **Vignettes en 512 × 512**, comme aujourd'hui (`scale: 1`). Le ×2 (1024 px, +25 % de temps,
   fichiers plus lourds) n'est pas retenu ; il ne coûterait qu'un paramètre si on y revient.
3. **Pas de cache disque des tuiles vectorielles** au lot 1 : cache en mémoire seulement. Un cache
   disque avec durée de vie s'ajoutera si VersaTiles le demande (§4.5).
4. **Le tracé passe à la palette des cartes** (`contracts/map-colors.yaml`, BRAND-12) : `track` du
   ton pour un parcours, `multiTrack` pour une sortie ou un voyage, avec liseré (§4.4).

Reste **[proposé]** : la concurrence du service, deux rendus à la fois et une file de 8 (§4.5).
