-- docs/LEDGER_*.md API-267: deleting a place leaves the rides and trip stages that named it without
-- one, as V98 and V99 do for the templates and the team defaults. The two foreign keys of the
-- initial schema had no ON DELETE, so the deletion failed. The previous release never relied on the
-- refusal: it keeps working during the start-first deploy.
alter table team_entities drop constraint FKjukml9fp2eipuhmugtiaf12gs;
alter table team_entities add constraint FKjukml9fp2eipuhmugtiaf12gs
  foreign key (place_end_id) references places (id) on delete set null;
alter table team_entities drop constraint FKm7w1a9lbh6795ida5u4n95vdv;
alter table team_entities add constraint FKm7w1a9lbh6795ida5u4n95vdv
  foreign key (place_start_id) references places (id) on delete set null;
-- The deletion looks for the rows that name the place.
create index idx_team_entities_place_start on team_entities (place_start_id) where place_start_id is not null;
create index idx_team_entities_place_end on team_entities (place_end_id) where place_end_id is not null;

-- docs/LEDGER_*.md API-293: a trip published at its scheduled time left its stages in draft. A stage
-- has no status of its own to lose: it always follows its trip's.
update team_entities stage
set status = trip.status, version = stage.version + 1
from team_entities trip
where stage.trip_id = trip.id
  and stage.status = 'DRAFT'
  and trip.status = 'PUBLISHED';
