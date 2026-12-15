-- docs/LEDGER_*.md API-281: the named passes, saddles and peaks osm-route-details finds along a
-- track (api 1.18), which name its climbs on read. Purely additive for the start-first rolling
-- deploy: the previous release neither reads nor writes the columns; the rows it inserts start
-- null and the backfill fills them.
alter table gpx_tracks add column named_features jsonb;
alter table gpx_previews add column named_features jsonb;

-- What NamedFeaturesBackfill looks for. The 1 is NamedFeaturesDocument.VERSION, inlined: a bump
-- of it recreates this index in its migration.
create index gpx_tracks_named_features_behind on gpx_tracks (route_id)
  where named_features is null or (named_features->>'v')::int < 1;
