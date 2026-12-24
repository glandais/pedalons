-- docs/LEDGER_*.md API-343. A ride leaves at the first departure of its groups, computed in SQL:
-- this index makes that min() a probe.
create index idx_ride_groups_ride_start on ride_groups (ride_id, start_at);

-- Upcoming rides where a group entered after midnight (00:30 for a ride at 23:00) was stored on the
-- ride's own date, 22 h 30 before it: moved to the next day. Only before 06:00 and more than 12 h
-- before the ride, which is unambiguous. The cleared end is filled again by
-- PublicationEndBackfill at startup; readers fall back meanwhile.
with moved as (
  update ride_groups g
     set start_at = ((g.start_at at time zone te.timezone) + interval '1 day') at time zone te.timezone
    from team_entities te
   where te.id = g.ride_id
     and te.date_time > now()
     and cast(g.start_at at time zone te.timezone as date) = cast(te.date_time at time zone te.timezone as date)
     and cast(g.start_at at time zone te.timezone as time) < time '06:00'
     and cast(te.date_time at time zone te.timezone as time)
         - cast(g.start_at at time zone te.timezone as time) > interval '12 hours'
  returning g.ride_id)
update team_entities te set end_date_time = null
 where te.id in (select ride_id from moved);
