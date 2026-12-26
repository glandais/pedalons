# Tuile ordinaire : faut-il la planifier avec ses valeurs ? (26 décembre 2026, `API-309`)

La [note du 20 décembre](2026-12-20-mesure-tuile-chaleur-reecriture.md) avait vu la tuile de parcours ordinaire
(`RouteRepository.mvtTile`) ralentir une fois le plan générique de PostgreSQL adopté. Question ici : lui appliquer,
ainsi qu'à `RouteRepository.bounds`, le `set local plan_cache_mode = force_custom_plan` de `heatTile` ?

**Verdict : non selon le critère fixé avant la mesure, mais un cas plaide pour le réglage.** Données synthétiques ; aucun code de
production n'est changé. Deux bancs, dont seul le second passe par le vrai HQL, Hibernate, pgJDBC et les versions de la production :

| | `psql`, PostgreSQL 18.6 (Mac mini) | `HeatTileBench`, PostgreSQL 18.1 (optiplex) |
|---|---|---|
| Tuiles chargées, jeu réaliste | 0 à 5 % à gagner | −8 à +8 % |
| Tuiles chargées, jeu concentré | 0 à 11 % à gagner | **27 et 34 % à gagner** aux zooms 6 et 8 de l'équipe, rien ailleurs |
| **Petite équipe installée au même endroit qu'une grosse**, réaliste | 16 ms au lieu de 3,4 | **120 à 150 ms au lieu de 15**, à tous les zooms |
| La même, concentré | 37 ms au lieu de 4 | **285 à 360 ms au lieu de 13 à 18** |
| Surcoût du réglage sur une tuile vide | 1 ms au plus | environ 3 ms |

- **Le critère n'est rempli dans aucun des deux bancs** : il demande un gain net sur le jeu réaliste.
- **Il ne voit pas la petite équipe**, dont la tuile coûte huit à dix fois trop cher aux volumes de la production. Le coût suit les
  traces de *toutes* les équipes du même endroit. C'est la ligne à regarder sur la vraie base.
- **`bounds` : pas de gain établi.**

**La mesure sur une copie de la vraie base reste à faire** ; la commande est plus bas.

## Critère, fixé avant la mesure

Pour changer une requête, il fallait les trois :

1. **Gain net** : dans au moins deux jeux, dont « réaliste », la moitié des tuiles chargées (500 traces ou plus) perdent au
   moins 15 % et 20 ms en `auto` par rapport à `force_custom_plan`.
2. **Pas de perte** : aucune tuile chargée ne prend plus de 10 % de plus ; entre 50 et 500 traces, au plus 10 % ou 5 ms, le plus
   grand des deux.
3. **Tuiles peu chargées** (moins de 50 traces, ou vides) : au plus 5 ms de plus en médiane.

Dans les deux bancs, les conditions 2 et 3 sont remplies partout, la première dans aucun jeu. Le critère ne cherche un gain que sur les
tuiles chargées ; il ne voit donc pas la petite équipe. Il n'a pas été modifié après coup : le cas est signalé, pas compté.

## Conditions du banc `psql`

- `backend/scripts/route-tile-plan-bench.sh synthetic` : PostgreSQL 18.6 et PostGIS 3.6.2 natifs (conda-forge), sur un Mac mini
  M1 de 8 Go. **La production est en 18.1 et 3.6.1** : le PostGIS 3.6.1 de conda-forge n'a pas `ST_AsMVT`.
- `shared_buffers` 128 Mo, `work_mem` 4 Mo, JIT actif : les réglages de la production. `fsync` coupé, sans effet sur une lecture.
- Schéma monté par les 149 migrations Flyway, donc les vrais index.
- **SQL transcrit à la main** du HQL, valeurs en paramètres, joué par `PREPARE` / `EXECUTE` dans `psql`. Ni Hibernate ni pgJDBC.
- Trois modes : `auto` (la production), `force_custom_plan` (« valeurs » ; `begin`, `set local` et `commit` comptés),
  `force_generic_plan` (« générique »).
- Trois tours entrelacés, une connexion neuve par tour et par mode, 12 exécutions de chauffe puis 10 mesurées. Médianes et 90e
  centile des 30, en ms, planification comprise. Aucune ligne n'a dépassé 20 % d'écart entre ses tours.
- Pour chaque cas, les trois modes rendent les mêmes entités (tuiles décodées) ou la même emprise.

| Jeu | Contenu |
|---|---|
| réaliste | 4 040 parcours, 14 équipes (2 780, 484, puis douze petites), chacune dans sa ville ; 80 % des départs près de celui de l'équipe (**hypothèse**) ; une équipe de 40 dans la ville de la plus grosse |
| concentré | 3 382 + 2 696 + 40 parcours, tous du même départ (le cas défavorable du 20 décembre) |
| dispersé | mêmes volumes, départs répartis sur la France |
| concentré ×5 | 16 910 + 13 480 + 40 parcours, même départ |

En ×5, seules les tuiles d'équipe sont mesurées, pour tenir dans la nuit. Aucune tuile de bordure n'y croise moins de 50 traces.

## `mvtTile` (banc `psql`)

« Écart » : ce que `auto` prend en plus (+) ou en moins (−) par rapport aux valeurs. Sauf pour la tuile vide du ×5, `auto` a
toujours adopté le plan générique : constaté dans `pg_prepared_statements`, pas supposé.

### Réaliste

| Appelant | Tuile | Traces | `auto` | 90e c. | Valeurs | 90e c. | Générique | Écart |
|---|---|---|---|---|---|---|---|---|
| équipe, membre | z6 | 2 780 | 193 | 193 | 185 | 187 | 192 | +4 % |
| équipe, membre | z8 | 2 379 | 173 | 174 | 170 | 170 | 173 | +2 % |
| équipe, membre | z11 | 2 205 | 183 | 183 | 178 | 180 | 183 | +2 % |
| équipe, membre | z13 | 2 068 | 179 | 180 | 176 | 177 | 179 | +2 % |
| équipe, membre | bordure z13 | 5 | 0,6 | 0,7 | 1,4 | 1,4 | 0,6 | −53 % |
| équipe, membre | vide z11 | 0 | 0,1 | 0,1 | 0,8 | 0,9 | 0,1 | −85 % |
| toutes, membre | z6 | 2 921 | 200 | 200 | 196 | 197 | 200 | +2 % |
| toutes, membre | z8 | 2 432 | 176 | 177 | 173 | 174 | 176 | +2 % |
| toutes, membre | z11 | 2 225 | 183 | 183 | 181 | 181 | 183 | +1 % |
| toutes, membre | z13 | 2 086 | 180 | 180 | 179 | 180 | 180 | +0 % |
| toutes, membre | bordure z13 | 5 | 0,6 | 0,7 | 1,4 | 1,4 | 0,6 | −54 % |
| toutes, membre | vide z11 | 0 | 0,1 | 0,1 | 0,9 | 0,9 | 0,1 | −86 % |
| toutes, anonyme | z6 | 1 829 | 130 | 130 | 124 | 124 | 130 | +5 % |
| toutes, anonyme | z8 | 1 508 | 113 | 113 | 110 | 110 | 113 | +3 % |
| toutes, anonyme | z11 | 1 365 | 118 | 119 | 117 | 117 | 118 | +1 % |
| toutes, anonyme | z13 | 1 281 | 116 | 117 | 115 | 116 | 116 | +1 % |
| toutes, anonyme | bordure z13 | 3 | 0,5 | 0,5 | 1,0 | 1,1 | 0,5 | −54 % |
| toutes, anonyme | vide z11 | 0 | 0,1 | 0,1 | 0,7 | 0,7 | 0,1 | −84 % |
| équipe moyenne, membre | z8 | 417 | 30 | 30 | 30 | 30 | 30 | +1 % |
| petite équipe, membre | z8 | 34 | 16 | 16 | 3,4 | 3,4 | 16 | +372 % |

### Concentré

| Appelant | Tuile | Traces | `auto` | 90e c. | Valeurs | 90e c. | Générique | Écart |
|---|---|---|---|---|---|---|---|---|
| équipe, membre | z6 | 3 382 | 250 | 250 | 226 | 226 | 250 | +11 % |
| équipe, membre | z8 | 3 382 | 264 | 265 | 240 | 241 | 264 | +10 % |
| équipe, membre | z11 | 3 382 | 306 | 306 | 293 | 293 | 305 | +4 % |
| équipe, membre | z13 | 3 382 | 316 | 317 | 303 | 303 | 316 | +4 % |
| équipe, membre | bordure z14 | 46 | 7,4 | 7,5 | 8,1 | 8,2 | 7,4 | −9 % |
| équipe, membre | vide z11 | 0 | 0,1 | 0,1 | 0,8 | 0,8 | 0,1 | −84 % |
| toutes, membre | z6 | 6 118 | 417 | 420 | 408 | 409 | 417 | +2 % |
| toutes, membre | z8 | 6 118 | 441 | 443 | 434 | 434 | 441 | +2 % |
| toutes, membre | z11 | 6 118 | 502 | 504 | 493 | 498 | 502 | +2 % |
| toutes, membre | z13 | 6 118 | 523 | 527 | 518 | 520 | 523 | +1 % |
| toutes, membre | bordure z14 | 83 | 10 | 10 | 11 | 11 | 10 | −7 % |
| toutes, membre | vide z11 | 0 | 0,1 | 0,1 | 0,8 | 0,9 | 0,1 | −85 % |
| toutes, anonyme | z6 | 6 118 | 413 | 415 | 409 | 411 | 413 | +1 % |
| toutes, anonyme | z8 | 6 118 | 437 | 439 | 436 | 440 | 437 | +0 % |
| toutes, anonyme | z11 | 6 118 | 498 | 500 | 490 | 492 | 498 | +2 % |
| toutes, anonyme | z13 | 6 118 | 520 | 521 | 516 | 517 | 520 | +1 % |
| toutes, anonyme | bordure z14 | 83 | 10 | 10 | 11 | 11 | 10 | −5 % |
| toutes, anonyme | vide z11 | 0 | 0,1 | 0,1 | 0,6 | 0,7 | 0,1 | −82 % |
| petite équipe, membre | z8 | 40 | 37 | 38 | 4,1 | 4,1 | 37 | +821 % |

### Dispersé

| Appelant | Tuile | Traces | `auto` | 90e c. | Valeurs | 90e c. | Générique | Écart |
|---|---|---|---|---|---|---|---|---|
| équipe, membre | z6 | 1 960 | 145 | 146 | 138 | 138 | 145 | +6 % |
| équipe, membre | z8 | 178 | 14 | 14 | 15 | 15 | 14 | −7 % |
| équipe, membre | z11 | 17 | 1,7 | 1,7 | 2,4 | 2,4 | 1,7 | −30 % |
| équipe, membre | z13 | 5 | 0,7 | 0,7 | 1,3 | 1,4 | 0,6 | −51 % |
| équipe, membre | bordure z13 | 5 | 0,7 | 0,7 | 1,3 | 1,4 | 0,6 | −52 % |
| équipe, membre | vide z11 | 0 | 0,1 | 0,1 | 0,8 | 0,9 | 0,1 | −86 % |
| toutes, membre | z6 | 3 567 | 244 | 246 | 240 | 241 | 244 | +2 % |
| toutes, membre | z8 | 315 | 23 | 23 | 24 | 24 | 23 | −7 % |
| toutes, membre | z11 | 23 | 2,1 | 2,1 | 2,8 | 2,9 | 2,1 | −27 % |
| toutes, membre | z13 | 8 | 0,9 | 0,9 | 1,6 | 1,7 | 0,9 | −46 % |
| toutes, membre | bordure z13 | 5 | 0,6 | 0,7 | 1,3 | 1,4 | 0,6 | −54 % |
| toutes, membre | vide z11 | 0 | 0,1 | 0,1 | 0,9 | 0,9 | 0,1 | −86 % |
| toutes, anonyme | z6 | 3 567 | 241 | 242 | 238 | 238 | 241 | +1 % |
| toutes, anonyme | z8 | 315 | 23 | 23 | 24 | 24 | 23 | −7 % |
| toutes, anonyme | z11 | 23 | 2,0 | 2,1 | 2,6 | 2,6 | 2,0 | −21 % |
| toutes, anonyme | z13 | 8 | 0,9 | 0,9 | 1,4 | 1,4 | 0,8 | −38 % |
| toutes, anonyme | bordure z13 | 5 | 0,6 | 0,6 | 1,2 | 1,2 | 0,6 | −49 % |
| toutes, anonyme | vide z11 | 0 | 0,1 | 0,1 | 0,6 | 0,7 | 0,1 | −83 % |
| petite équipe, membre | z8 | 3 | 2,2 | 2,2 | 2,9 | 2,9 | 2,2 | −25 % |

### Concentré ×5

| Appelant | Tuile | Traces | `auto` | 90e c. | Valeurs | 90e c. | Générique | Écart |
|---|---|---|---|---|---|---|---|---|
| équipe, membre | z6 | 16 910 | 1351 | 1353 | 1212 | 1214 | 1349 | +11 % |
| équipe, membre | z8 | 16 910 | 1427 | 1431 | 1286 | 1288 | 1424 | +11 % |
| équipe, membre | z11 | 16 910 | 1644 | 1714 | 1600 | 1603 | 1639 | +3 % |
| équipe, membre | z13 | 16 910 | 1688 | 1692 | 1637 | 1639 | 1688 | +3 % |
| équipe, membre | vide z11 | 0 | 0,5 | 0,6 | 0,8 | 0,8 | 0,1 | −35 % |
| petite équipe, membre | z8 | 40 | 263 | 265 | 5,2 | 5,6 | 263 | +4969 % |

## `bounds` (banc `psql`)

| Jeu | Appelant | Parcours | `auto` | Valeurs | Générique | Plan pris par `auto` | Écart |
|---|---|---|---|---|---|---|---|
| realiste | petite équipe, membre | 40 | 1,2 | 1,5 | 0,8 | valeurs | −16 % |
| realiste | équipe, membre | 2 780 | 29 | 30 | 29 | générique | −5 % |
| realiste | toutes, membre | 3 409 | 36 | 38 | 36 | générique | −4 % |
| concentre | petite équipe, membre | 40 | 1,5 | 1,8 | 1,1 | valeurs | −15 % |
| concentre | équipe, membre | 3 382 | 36 | 38 | 35 | générique | −6 % |
| concentre | toutes, membre | 6 118 | 66 | 69 | 66 | générique | −4 % |
| disperse | petite équipe, membre | 40 | 1,6 | 1,8 | 1,1 | valeurs | −15 % |
| disperse | équipe, membre | 3 382 | 37 | 38 | 36 | générique | −4 % |
| disperse | toutes, membre | 6 118 | 67 | 69 | 67 | générique | −3 % |
| concentre-x5 | petite équipe, membre | 40 | 4,2 | 4,5 | 3,5 | valeurs | −6 % |
| concentre-x5 | équipe, membre | 16 910 | 248 | 253 | 248 | générique | −2 % |
| concentre-x5 | toutes, membre | 30 430 | 447 | 457 | 447 | générique | −2 % |

Elle n'a pas d'emprise de tuile, donc pas le défaut de la fiche. Les deux plans lisent les traces par un parcours séquentiel.
La planification ajoute environ 0,5 ms ; le reste de l'écart (jusqu'à 10 ms en ×5) n'est pas expliqué.

## Le même essai par le vrai HQL (`HeatTileBench`)

Joué le 2026-12-26 sur optiplex : PostgreSQL 18.1 et PostGIS 3.6.1 (l'image des tests, musl), JIT actif, Hibernate et pgJDBC, trois tours
entrelacés. Jeux réaliste et concentré, 93 minutes ; dispersé et ×5 non joués. Médianes en ms.

| Jeu | Appelant | Tuile | Parcours | `auto` | Valeurs | Générique | Écart |
|---|---|---|---|---|---|---|---|
| réaliste | équipe | z6 | 2 780 | 676 | 642 | 712 | +5 % |
| réaliste | équipe | z8 | 2 392 | 629 | 630 | 628 | −0 % |
| réaliste | équipe | z11 | 2 231 | 685 | 662 | 687 | +3 % |
| réaliste | équipe | z13 | 2 054 | 715 | 664 | 696 | +8 % |
| réaliste | toutes, membre | z6 à z13 | 2 086 à 3 033 | 645 à 714 | 684 à 737 | 649 à 709 | −8 à −1 % |
| réaliste | toutes, anonyme | z6 à z13 | 1 251 à 1 813 | 429 à 478 | 412 à 456 | 428 à 476 | +2 à +7 % |
| réaliste | petite équipe | z6 | 40 | 146 | 14,5 | 150 | **+908 %** |
| réaliste | petite équipe | z8 | 35 | 122 | 14,4 | 121 | **+744 %** |
| réaliste | petite équipe | z11 | 33 | 138 | 14,5 | 139 | **+855 %** |
| réaliste | petite équipe | z13 | 31 | 134 | 14,9 | 135 | **+794 %** |
| concentré | équipe | z6 | 2 696 | 800 | 629 | 808 | **+27 %** |
| concentré | équipe | z8 | 2 696 | 887 | 660 | 849 | **+34 %** |
| concentré | équipe | z11 | 2 696 | 1 005 | 1 005 | 1 010 | −0 % |
| concentré | équipe | z13 | 2 696 | 1 065 | 1 053 | 1 061 | +1 % |
| concentré | toutes | z6 à z13 | 6 118 | 1 423 à 1 917 | 1 407 à 1 960 | 1 428 à 1 916 | −4 à +2 % |
| concentré | petite équipe | z6 à z13 | 40 | 286 à 360 | 13,5 à 17,9 | 284 à 367 | **+1 848 à +2 143 %** |
| les deux | tous | vide | 0 | 0,9 à 1,6 | 3,5 à 4,9 | 1,9 à 2,8 | −74 à −67 % |

`bounds` : +15 % pour l'équipe du jeu réaliste (352 ms au lieu de 307), entre −4 et +4 % pour les autres grosses lectures. L'écart isolé
de 15 % n'est pas expliqué : le mode générique y est aussi à 345, et ce banc ne donne pas la dispersion de ses tours.

Deux réserves : la tuile « bordure z13 » de ce banc est vide, elle ne dit rien d'une tuile croisant quelques traces ; et la « grosse »
équipe du jeu concentré est ici celle de 2 696 parcours, contre 3 382 dans le banc `psql`.

## Les plans (banc `psql`)

Relevés par `EXPLAIN (ANALYZE, BUFFERS) EXECUTE`, à part des chronométrages.

**L'erreur d'estimation est réelle.** Le plan générique attend une trace, quelle que soit la tuile. Il part toujours de
`idx_gpx_tracks_geometry`, puis cherche chaque parcours par `team_entities_pkey`. Avec les valeurs, PostgreSQL prend souvent
le même index spatial aux zooms 11 et 13, et part souvent des parcours de l'équipe (`idx_gpx_tracks_route`) aux zooms 6 et 8.

**Elle coûte peu sur une tuile chargée, parce que presque tout le temps est ailleurs.** Concentré, équipe, zoom 6 :

| | Générique | Valeurs |
|---|---|---|
| Lignes estimées / réelles | 1 / 3 382 | 1 519 / 3 382 |
| Traces lues et comparées à la tuile | 6 118 (toutes équipes) | 3 382 (l'équipe) |
| Lecture et jointures | 46 ms | 22 ms |
| Construction de la tuile (projection, simplification, `ST_AsMVT`) | 204 ms | 203 ms |
| Exécution | 250 ms | 225 ms |

La construction est la même dans les deux plans : le réglage ne peut agir que sur les 46 ms.

**Elle coûte cher quand les traces lues sont surtout celles des autres.** Petite équipe, zoom 8 :

```
réaliste, générique : 15,9 ms
  Index Scan using idx_gpx_tracks_geometry on gpx_tracks    rows=1 estimée, 2470 réelles
  Index Scan using team_entities_pkey on team_entities      loops=2470, 34 gardées
réaliste, valeurs : 2,5 ms
  Bitmap Index Scan on idx_team_entities_team_end           190 lignes de l'équipe
  Index Scan using idx_gpx_tracks_route on gpx_tracks       loops=190, 34 gardées
×5, générique : 268 ms
  Bitmap Heap Scan on gpx_tracks                            rows=3 estimées, 30430 réelles
  Index Scan using team_entities_pkey on team_entities      loops=30430, 40 gardées
```

**Pourquoi `heatTile` en avait besoin, et pas elle.** La tuile de chaleur joignait à ces lignes une table de poids sans index,
en boucle imbriquée : l'erreur s'y multipliait. Ici chaque ligne de trop ne coûte qu'une lecture par clé.

**Le JIT** se déclenche sur cinq plans « valeurs » au coût estimé supérieur à 100 000 ; il y prend 6 à 12 ms, déjà comptés.

## Écart avec le 20 décembre

La note du 20 donnait 431-464 ms aux premières exécutions puis 537-656 ms, soit bien plus que les 4 à 11 % d'ici sur un jeu
comparable. Cause non établie. Ses séries n'étaient pas entrelacées et cette même tuile y variait de 411 à 998 ms ; machine,
construction de PostgreSQL (musl) et chemin (Hibernate, pgJDBC) différaient aussi. **Par le vrai HQL, l'ordre de grandeur du 20 se retrouve**
(+27 et +34 % sur le jeu concentré, zooms 6 et 8) : le banc `psql` sous-estime donc le coût du plan générique ;
ce qui, de la machine, de l'image ou du chemin, fait la différence n'est pas établi.

## Limites

- Données synthétiques, et pas le serveur de production. Le banc `psql` n'a ni Hibernate ni pgJDBC, et **même ses rapports sont trop
  optimistes** ; en cas de désaccord, croire `HeatTileBench`.
- Tout tient en mémoire, ou presque : une base plus froide paierait davantage les traces lues pour rien.
- Les filtres (recherche, distance, étiquettes) ne sont pas mesurés : chacun fait une autre requête préparée.
- `HeatTileBench` n'a été joué que sur deux jeux ; pas de plans relevés dans ce banc.

## Refaire la mesure sur une copie de la vraie base

Le mode `copy` lit une base déjà restaurée, en lecture seule, et n'affiche que des rangs, des volumes et des temps. Essayé sur un
`pg_dump` / `pg_restore` du jeu réaliste : mêmes chiffres à 1 ms près, en dix minutes. Le conteneur ci-dessous, lui, n'a pas été essayé.

Depuis la racine du dépôt, sur une machine avec Docker, `psql` et Node, `postgres.dump` étant une sauvegarde déchiffrée :

```bash
docker run -d --name api309 --shm-size 256m -e POSTGRES_HOST_AUTH_METHOD=trust -p 127.0.0.1:55432:5432 \
  imresamu/postgis:18-3.6-alpine@sha256:fbf9df37d2ab1c4e8752569f84b1fdbfbf9616ee65d8cf6aa0255b7fc758b9fd
until docker exec api309 pg_isready -h 127.0.0.1 -U postgres; do sleep 1; done
docker exec api309 createdb -U postgres -T template0 pedalons_copy
docker exec -i api309 pg_restore --no-owner --no-acl -U postgres -d pedalons_copy < postgres.dump
docker exec api309 psql -U postgres -d pedalons_copy -c 'vacuum analyze'

PGHOST=127.0.0.1 PGPORT=55432 PGUSER=postgres PGDATABASE=pedalons_copy \
  backend/scripts/route-tile-plan-bench.sh copy --this-is-a-copy

docker rm -f -v api309
```

Le `vacuum analyze` est indispensable : sans statistiques, les plans ne sont pas ceux de la production. Le rapport est dans
`backend/target/plan-bench/report-copy.md`, avec le verdict du même critère (sur ce seul jeu).

**Comment le lire** : si le critère dit « oui », appliquer le réglage à la requête concernée. S'il dit « non », regarder la ligne
« petite équipe » : le script prend l'équipe de 5 à 49 parcours dont la tuile de zoom 8 contient le plus de traces. Quelques
millisecondes : écarter la fiche. Des dizaines : le réglage se défend pour ce cas seul, puisqu'il coûte 1 à 3 ms ailleurs. Le mode `copy`
passe par `psql` : ses écarts sont un minimum.

## Rejouer

```bash
backend/scripts/route-tile-plan-bench.sh synthetic                      # les quatre jeux, environ une heure et demie
backend/scripts/route-tile-plan-bench.sh synthetic realiste             # un seul
# Le vrai HQL (Docker ; sur optiplex depuis le Mac mini) : 1 h 30 pour ces deux jeux. Quarkus signale un blocage après dix minutes, à ignorer.
cd backend && mvn test -Dtest=HeatTileBench -Dheatbench.plans=true -Dheatbench.plans.sets=realiste,concentre
```

Hors d'un Mac Apple Silicon, `PG_BIN` désigne le dossier `bin` d'un PostgreSQL 18 avec PostGIS. Plans complets :
`backend/target/plan-bench/plans/`.
