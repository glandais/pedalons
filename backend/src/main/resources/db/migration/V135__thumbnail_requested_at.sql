-- A ride or a trip whose thumbnails are to be drawn after the save answered (docs/LEDGER_*.md
-- OPS-78): set by the save in its own transaction, cleared by the drawing. Nullable, no default: the
-- previous release does not map it and ignores it (rolling deploy). Written by native updates only,
-- like thumbnail_version.
alter table team_entities add column thumbnail_requested_at timestamptz;

create index team_entities_thumbnail_requested
  on team_entities (thumbnail_requested_at desc) where thumbnail_requested_at is not null;
