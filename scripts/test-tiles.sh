#!/usr/bin/env bash
# Rebuilds backend/src/test/tiles/nantes.versatiles (Git LFS), the street tiles static-map draws the
# thumbnails of the backend tests with (StaticMapTestResource). Needs docker; downloads only the byte
# ranges it needs.
#
#   scripts/test-tiles.sh
#
# The tracks of those tests must stay inside BBOX: outside it static-map asks tiles.versatiles.org.
# Same planet release as the shared stack's (docs/OPERATIONS.md, « The street tiles »). SOURCE, a URL,
# overrides it.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE="$(sed -n 's|^ *image: *\(versatiles/versatiles:[^ ]*\) *$|\1|p' "$ROOT/docker-compose.shared.yml")"
SOURCE="${SOURCE:-https://download.versatiles.org/osm-vector/osm-vector.20261027.versatiles}"
# Every .gpx of backend/src/test/resources that the tests draw, and the tracks written in Java.
BBOX="-1.61,47.0,-0.86,47.51"
# Zoom 14 weighs more than all the rest: only where a track is short enough to be drawn at it.
BBOX_14="-1.56,47.19,-1.53,47.22"

dir="$ROOT/backend/src/test/tiles"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$dir"

cat > "$work/nantes.vpl" <<VPL
from_stacked [
  from_container filename="$SOURCE" | filter level_min=6 level_max=13 bbox=[$BBOX] bbox_border=1,
  from_container filename="$SOURCE" | filter level_min=14 level_max=14 bbox=[$BBOX_14] bbox_border=2
]
VPL
# No --compress: the tiles keep the brotli of the planet.
docker run --rm --user "$(id -u):$(id -g)" --volume "$work:/work" "$IMAGE" \
  convert /work/nantes.vpl /work/nantes.versatiles
install -m 644 "$work/nantes.versatiles" "$dir/nantes.versatiles"
ls -lh "$dir/nantes.versatiles"
