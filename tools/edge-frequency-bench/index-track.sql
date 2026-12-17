-- usage: psql -d DB -v docs=/abs/path/documents.csv -f index-track.sql, after variants.sql
-- The cost of indexing one track from its stored document (one in forty), then everything is rolled back.
\set ON_ERROR_STOP 1
create temp table docs(track_id bigint, doc jsonb);
\set cmd '\\copy docs from ' :docs
:cmd
begin;
create temp table took(ms double precision, edges int);
do $$
declare r record; t0 timestamptz; n int;
begin
  for r in select * from docs loop
    t0 := clock_timestamp();
    drop table if exists x;
    create temp table x as
      select distinct on (id) id, geom from (
        select ('x' || substr(md5(least(a, b) || '|' || greatest(a, b) || '|' || round(len)), 1, 16))::bit(64)::bigint id,
          st_transform(st_linefromencodedpolyline(g, 6), 3857) geom
        from (select r.doc->'nodes'->((e->>'fn')::int)->>0 a, r.doc->'nodes'->((e->>'tn')::int)->>0 b, (e->>'len')::numeric len, e->>'g' g
              from jsonb_array_elements(r.doc->'edges') e where not (e->>'p')::boolean and e ? 'fn' and e ? 'tn') q) k order by id;
    insert into c_edges select id, geom from x order by id on conflict do nothing;
    insert into route_edges select r.track_id, id from x on conflict do nothing;
    get diagnostics n = row_count;
    insert into took values (extract(epoch from clock_timestamp() - t0) * 1000, n);
  end loop;
end $$;
select count(*) tracks, round(avg(edges)) edges, round(percentile_cont(.5) within group (order by ms)::numeric, 1) median_ms,
  round(percentile_cont(.95) within group (order by ms)::numeric, 1) p95_ms, round(max(ms)::numeric, 1) max_ms from took;
rollback;
