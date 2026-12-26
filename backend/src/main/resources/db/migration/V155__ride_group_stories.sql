-- After the ride: who came and how it went, per group (docs/LEDGER_*.md API-347).
-- On for every existing team; the previous release neither reads nor writes the column.
alter table teams add column enable_ride_stories boolean not null default true;

-- A table of its own: the previous release rewrites and deletes ride_groups without knowing it.
create table ride_group_stories
(
    id                bigint                      not null,
    ride_group_id     bigint                      not null,
    turnout           varchar(120),
    text              varchar(2000),
    written_as_leader boolean                     not null,
    last_editor_id    bigint                      not null,
    created_by_id     bigint                      not null,
    created_at        timestamp(6) with time zone not null,
    updated_at        timestamp(6) with time zone not null,
    version           bigint,
    primary key (id)
);
alter table ride_group_stories add constraint uk_ride_group_stories_group unique (ride_group_id);
alter table ride_group_stories add constraint fk_ride_group_stories_group
    foreign key (ride_group_id) references ride_groups on delete cascade;
alter table ride_group_stories add constraint fk_ride_group_stories_editor
    foreign key (last_editor_id) references users;
alter table ride_group_stories add constraint fk_ride_group_stories_creator
    foreign key (created_by_id) references users;
create index idx_ride_group_stories_editor on ride_group_stories (last_editor_id);
create index idx_ride_group_stories_creator on ride_group_stories (created_by_id);

-- A report of a text keeps the whole of it (2000 characters and its names). Widening only: the
-- previous release still writes at most 1000.
alter table content_reports alter column excerpt type varchar(3000);
