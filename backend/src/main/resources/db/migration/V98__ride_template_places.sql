-- docs/LEDGER_*.md API-233: a ride template carries an optional start and end place, prefilled on
-- the rides created from it. Nullable without default: the previous release neither reads nor
-- writes them during the start-first deploy. Deleting a place leaves the template without it.
alter table ride_templates
  add column place_start_id bigint references places (id) on delete set null,
  add column place_end_id bigint references places (id) on delete set null;
create index idx_ride_templates_place_start on ride_templates (place_start_id) where place_start_id is not null;
create index idx_ride_templates_place_end on ride_templates (place_end_id) where place_end_id is not null;
