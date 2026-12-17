# Banc de la fréquentation par arête OSM (`API-209`)

Génère un réseau de rues et des parcours synthétiques, calés sur les effectifs de production du 14 novembre 2026, puis
chronomètre la tuile « nombre de parcours par arête » contre la tuile ordinaire. Résultats et avis :
[note de mesure](../../docs/research/2026-12-17-mesure-frequentation-par-arete.md).

**Banc figé** : la trace de la mesure du 17 décembre 2026, pas un outil entretenu. Les requêtes sont transcrites à la main
de `TeamEntityRepository` et `RouteRepository`.

Il faut PostgreSQL 18 avec PostGIS 3.6, et Python 3 avec `numpy`, `scipy` (et `matplotlib` pour `draw.py`). Sans rien
installer sur la machine, depuis la racine du dépôt, avec [micromamba](https://mamba.readthedocs.io) :

```bash
micromamba create -p target/edge-bench/pg -c conda-forge postgresql=18 postgis=3.6
micromamba create -p target/edge-bench/py -c conda-forge python=3.13 numpy scipy matplotlib-base
```

Serveur neuf, `shared_buffers=128MB`, `work_mem=4MB`, variables `PG*` exportées, et les deux `bin` dans le `PATH`. Ensuite :

```bash
T=$PWD/tools/edge-frequency-bench; W=$PWD/target/edge-bench/work
createdb bench
for f in $(ls backend/src/main/resources/db/migration/*.sql | sort -V); do psql -d bench -Xq -v ON_ERROR_STOP=1 -1 -f $f; done

for d in hi lo; do                                  # hi : 188 000 arêtes distinctes, lo : 76 000
  SKEW=1 python $T/generate.py $W/$d $d             # SKEW ne sert qu'à lo ; tirage fixé, sorties identiques
  createdb -T bench $d
  psql -d $d -v dir=$W/$d -f $T/load.sql
  psql -d $d -f $T/variants.sql
  psql -d $d -f $T/variant-ab.sql
  python $T/bench.py $d $W/$d.json                  # une vingtaine de minutes ; noms de requêtes en plus pour filtrer
  python $T/check.py $d /dev/null                   # mêmes comptes par deux requêtes, arêtes réellement dessinées
  psql -d $d -v docs=$W/$d/documents.csv -f $T/index-track.sql
done
python $T/draw.py hi $W/coarse.png
```

`real-share.sql` ne dépend pas du banc : elle se lance, en lecture seule, sur une copie de la vraie base.
