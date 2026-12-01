-- docs/LEDGER_*.md API-238. MapThumbnailRenderer.VERSION 3: thumbnails drawn by static-map. The
-- partial index of V94 inlines the version: recreated with the same definition and 3. Rolling
-- deploy: the previous release still queries `thumbnail_version < 2`, which PostgreSQL proves
-- implies this predicate, so it keeps using the index; nothing else changes in the schema.
drop index if exists team_entities_thumbnail_behind;
create index team_entities_thumbnail_behind on team_entities (created_at desc, id desc)
  where deleted = false and (thumbnail_version is null or thumbnail_version < 3);
