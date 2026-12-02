# Évaluation de @versatiles/png-renderer pour les vignettes de carte

Banc comparant le rendu actuel (`MapThumbnailRenderer` : tileserver-gl raster 256 px + vcyclist
`TileMapProducer`) et `@versatiles/png-renderer` 2.9.1 sur le même style `cycling-road(-dark)`.

```bash
pnpm install
docker run -d --rm --name eval-tileserver -p 127.0.0.1:18580:8080 \
  -v "$PWD/../../data/tileserver:/data:ro" maptiler/tileserver-gl:v5.7.0
R=../../backend/src/test/resources
node --expose-gc bench.mjs http://127.0.0.1:18580 out $R/example.gpx $R/two_tracks.gpx
node --expose-gc throughput.mjs $R/example.gpx 30 1      # n, concurrence, [scale]
```

`bench.mjs` écrit, par GPX et par ton : avant / après / après au zoom ajusté / fonds seuls / diff.
