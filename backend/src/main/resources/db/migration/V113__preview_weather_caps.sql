-- What bounds the weather of the GPX previews (docs/LEDGER_*.md API-154).
--
-- weather_cells.preview_only: no ride, trip or departure point asks for this cell, only dated GPX
-- previews. The fetch worker serves the others first. The default is what the previous release,
-- which does not know the column, writes during a rolling deploy: such a cell is served first until
-- the next planner pass, five minutes at most.
alter table weather_cells
    add column preview_only boolean not null default false;

-- The saves of one user on one UTC day that made the weather cache ask for the cells of a GPX preview: one
-- row per user and day, incremented by an upsert, so concurrent backends share the count. Deleting
-- the preview does not give the save back. Rows of past days are purged with router_daily_calls
-- (PlannerQuotaCleanupScheduler). A new table the previous release never reads.
create table preview_forecast_daily_saves
(
    id      bigint  not null primary key,
    user_id bigint  not null references users (id),
    day     date    not null,
    saves   integer not null,
    constraint uk_preview_forecast_daily_saves_user_day unique (user_id, day)
);

create index idx_preview_forecast_daily_saves_day on preview_forecast_daily_saves (day);
