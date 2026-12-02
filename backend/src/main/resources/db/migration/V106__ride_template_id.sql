-- docs/LEDGER_*.md API-244: a ride remembers the template it was created from, so that a ride made
-- again from it carries on the template's numbering. team_entities is the single table of
-- publications: the column is only ever set on rides. Nullable without default, no back-fill by
-- name: the previous release neither reads nor writes it during the start-first deploy. Deleting a
-- template leaves the ride without it.
alter table team_entities
  add column template_id bigint references ride_templates (id) on delete set null;
create index idx_team_entities_template on team_entities (template_id) where template_id is not null;
