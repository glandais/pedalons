-- One forecast model per ride (docs/LEDGER_NEXT.md API-344). weather_hourly keeps its shape, its
-- primary key and the previous release's ON CONFLICT: it now holds ECMWF. The Météo-France series
-- lives beside it.

-- Written with the same value as fetched_at, by this release only: a cell the previous release
-- refreshes moves fetched_at alone, and its Météo-France rows are then ignored.
alter table weather_cells add column models_fetched_at timestamp(6) with time zone;

create table weather_hourly_meteofrance (
  cell_id bigint not null,
  time timestamp(6) with time zone not null,
  temperature double precision not null,
  apparent_temperature double precision not null,
  precipitation double precision not null,
  weather_code integer not null,
  wind_speed double precision not null,
  wind_direction double precision not null,
  wind_gusts double precision,
  primary key (cell_id, time)
);
alter table weather_hourly_meteofrance add constraint fk_weather_hourly_meteofrance_cell
  foreign key (cell_id) references weather_cells on delete cascade;
create index idx_weather_hourly_meteofrance_time on weather_hourly_meteofrance (time);

-- The cells and the window of each ride, trip stage, or trip without stage (owner_id), as the
-- planner last saw them. No foreign key to the publications, to take no lock on them; the cells in
-- an array, so a purged one reads as not covered instead of leaving the list.
create table weather_needs (
  owner_id bigint not null primary key,
  cell_ids bigint[] not null,
  from_time timestamp(6) with time zone not null,
  to_time timestamp(6) with time zone not null,
  updated_at timestamp(6) with time zone not null
);
create index idx_weather_needs_to on weather_needs (to_time);
