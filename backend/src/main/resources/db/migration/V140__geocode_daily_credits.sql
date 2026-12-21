-- The Stadia Maps geocoder credits one user spent on one UTC day (docs/LEDGER_*.md API-313): GET
-- /api/geocode/place costs 20 credits a call, /search 1. One row per user and day, incremented by
-- an upsert that refuses to pass the cap, so concurrent backends share the count. Rows of past days
-- are purged with router_daily_calls (PlannerQuotaCleanupScheduler). A new table the previous
-- release never reads.
create table geocode_daily_credits
(
    id      bigint  not null primary key,
    user_id bigint  not null references users (id),
    day     date    not null,
    credits integer not null,
    constraint uk_geocode_daily_credits_user_day unique (user_id, day)
);

create index idx_geocode_daily_credits_day on geocode_daily_credits (day);
