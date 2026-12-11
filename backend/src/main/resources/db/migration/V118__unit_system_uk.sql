-- API-103: a third unit system, UK (miles, mph, feet, but °C and mm).
-- The unit_system CHECK was created inline (unnamed) in V2; Postgres auto-named it
-- users_unit_system_check, so we drop and recreate it widened. Widening only: the previous
-- release still reads the schema during a rolling deploy.

alter table users
    drop constraint if exists users_unit_system_check;
alter table users
    add constraint users_unit_system_check
        check (unit_system in ('METRIC', 'IMPERIAL', 'UK'));
