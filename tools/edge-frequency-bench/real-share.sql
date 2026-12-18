-- Read only, for a copy of the real database: how much of the routes the edge mode would lose, and how many distinct
-- edges there are. usage: psql -d COPY -f real-share.sql
\set ON_ERROR_STOP 1
begin read only;

\echo 1. Tracks by the state of their document
select count(*) tracks,
  count(*) filter (where d is null) no_document,
  count(*) filter (where d->>'status' = 'too_short') too_short,
  count(*) filter (where d->>'status' = 'ok') ok
from (select gt.network_edges d from gpx_tracks gt join team_entities te on te.id = gt.route_id where not te.deleted) t;

\echo 2. Kilometres: matched, then kept once partial edges are left out
with t as (
  select gt.id, (d->>'len')::float8 len, (d->>'covered')::float8 covered,
    (select coalesce(sum((e->>'trv')::float8), 0) from jsonb_array_elements(d->'edges') e
      where not coalesce((e->>'p')::boolean, false) and e ? 'fn' and e ? 'tn' and e ? 'g') kept
  from (select gt.id, gt.network_edges d from gpx_tracks gt join team_entities te on te.id = gt.route_id
        where not te.deleted and gt.network_edges->>'status' = 'ok') gt)
select round(sum(len)::numeric / 1000) km, round((100 * sum(covered) / sum(len))::numeric, 1) matched_pct,
  round((100 * sum(kept) / sum(len))::numeric, 1) kept_pct,
  count(*) filter (where kept < 0.95 * len) lose_over_5pct, count(*) filter (where kept < 0.8 * len) lose_over_20pct,
  count(*) filter (where kept = 0) vanish, count(*) tracks
from t;

\echo 3. Unmatched metres by reason
select r.key reason, round(sum(r.value::numeric) / 1000, 1) km, count(*) tracks
from gpx_tracks gt join team_entities te on te.id = gt.route_id, jsonb_each_text(gt.network_edges->'unmatched') r
where not te.deleted and gt.network_edges->>'status' = 'ok' group by 1 order by 2 desc;

\echo 4. Observations and distinct edges of the five largest teams (key of SPEC.md: both nodes, unordered, and the length)
with big as (select team_id from team_entities where entity_type = 2 and not deleted group by 1 order by count(*) desc limit 5),
  k as (
    select te.team_id, gt.id, least(a.v, b.v) a, greatest(a.v, b.v) b, round((e->>'len')::numeric) len
    from gpx_tracks gt join team_entities te on te.id = gt.route_id join big on big.team_id = te.team_id,
      jsonb_array_elements(gt.network_edges->'edges') e,
      lateral (select gt.network_edges->'nodes'->((e->>'fn')::int)->>0 v) a,
      lateral (select gt.network_edges->'nodes'->((e->>'tn')::int)->>0 v) b
    where not te.deleted and gt.network_edges->>'status' = 'ok' and not coalesce((e->>'p')::boolean, false)
      and e ? 'fn' and e ? 'tn')
select team_id, count(distinct id) tracks, count(distinct (id, a, b, len)) observations, count(distinct (a, b, len)) edges from k group by 1 order by 2 desc;
rollback;
