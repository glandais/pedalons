-- usage: psql -d DB -f variant-ab.sql, after variants.sql. A and B together: coarse levels, one row per route,
-- cells of 6 screen pixels up to zoom 10 and 8 at zooms 11 and 12.
\set ON_ERROR_STOP 1
\timing on
create temp table lv as select z, 40075016.6855785 / 2^z / 512 * case when z >= 11 then 8 else 6 end cell from generate_series(6, 12) z;
create temp table m as
  select z, edge_id, least(a, b) a, greatest(a, b) b, cell from (
    select z, e.id edge_id, cell, array[floor(st_x(st_startpoint(geom)) / cell)::int, floor(st_y(st_startpoint(geom)) / cell)::int] a,
      array[floor(st_x(st_endpoint(geom)) / cell)::int, floor(st_y(st_endpoint(geom)) / cell)::int] b
    from edges_m e cross join lv) q where a <> b;
create table ab_edges as select z, ('x' || substr(md5(z || a::text || b::text), 1, 16))::bit(64)::bigint id,
    st_setsrid(st_makeline(st_makepoint((a[1] + .5) * cell, (a[2] + .5) * cell), st_makepoint((b[1] + .5) * cell, (b[2] + .5) * cell)), 3857)::geometry(LineString,3857) geom
  from (select distinct z, a, b, cell from m) q;
alter table ab_edges add primary key(id);
create index ab_edges_geom on ab_edges using gist(geom);
create index on m(edge_id);
analyze m;
create table ab_route_edges as select distinct m.z::smallint z, gt.route_id, ('x' || substr(md5(m.z || a::text || b::text), 1, 16))::bit(64)::bigint edge_id
  from route_edges re join gpx_tracks gt on gt.id = re.track_id join m using (edge_id);
alter table ab_route_edges add primary key(route_id, z, edge_id);
create index ab_route_edges_edge on ab_route_edges(edge_id, route_id);
vacuum analyze;
select z, count(*) observations, count(distinct edge_id) edges from ab_route_edges group by 1 order by 1;
select relname, pg_size_pretty(pg_total_relation_size(oid)) total from pg_class where relkind = 'r' and relname like 'ab\_%' order by 1;
