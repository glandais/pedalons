-- docs/LEDGER_*.md MOB-273: the stage whose thread a comment notification is about, frozen at fan-out
-- so that its links open the stage rather than the trip. Nullable, no default: the previous release
-- does not map it and leaves it empty (rolling deploy), and older rows keep opening the trip.
alter table notification_events add column stage_slug varchar(250);
