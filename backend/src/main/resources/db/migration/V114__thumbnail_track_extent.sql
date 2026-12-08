-- docs/LEDGER_*.md API-255. MapThumbnailRenderer.VERSION 4: square thumbnails with more map around
-- the tracks, and the extent of those tracks in the picture. Null: drawn before version 4.
-- Rolling deploy: the previous release ignores the columns. A thumbnail it redraws meanwhile keeps
-- the row's extent but is stamped 3, so the catch-up draws it again.
alter table assets
  add column track_extent_width double precision,
  add column track_extent_height double precision;
alter table gpx_previews
  add column track_extent_width double precision,
  add column track_extent_height double precision;

-- The partial index of V94 (recreated by V101) inlines the version. `< 3` still implies `< 4`: the
-- previous release keeps using it.
drop index if exists team_entities_thumbnail_behind;
create index team_entities_thumbnail_behind on team_entities (created_at desc, id desc)
  where deleted = false and (thumbnail_version is null or thumbnail_version < 4);
