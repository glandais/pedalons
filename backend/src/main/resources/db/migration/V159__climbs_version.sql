-- docs/LEDGER_*.md API-352: which climb detector found the climbs of a track, so that those of an
-- earlier one are detected again on the stored points. Purely additive for the start-first rolling
-- deploy: the previous release neither reads nor writes the column; the rows it inserts start null
-- and the backfill takes them.
alter table gpx_tracks add column climbs_version smallint;

-- What ClimbsBackfill looks for. The 1 is GpxTrack.CLIMBS_VERSION, inlined: a bump of it recreates
-- this index in its migration.
create index gpx_tracks_climbs_behind on gpx_tracks (route_id)
  where climbs_version is null or climbs_version < 1;
