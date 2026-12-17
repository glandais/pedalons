-- usage: psql -d DB -f variants.sql, after load.sql. Tables of the three variants of SPEC.md, step 2B.
\set ON_ERROR_STOP 1
\timing on
-- B. one row per route
create table b_route_edges as select distinct gt.route_id, re.edge_id from route_edges re join gpx_tracks gt on gt.id = re.track_id;
alter table b_route_edges add primary key(route_id, edge_id);
create index b_route_edges_edge on b_route_edges(edge_id, route_id);
-- C. one array per track; hashed ids, as the real key is a hash (sequential ones would compress far too well)
create table c_edges as select ('x' || substr(md5(id::text), 1, 16))::bit(64)::bigint id, geom from edges_m;
alter table c_edges add primary key(id);
create index c_edges_geom on c_edges using gist(geom);
create table c_track_edges as select track_id, array_agg(('x' || substr(md5(edge_id::text), 1, 16))::bit(64)::bigint) ids from route_edges group by 1;
alter table c_track_edges add primary key(track_id);
-- A. coarse levels: an edge whose ends fall in two cells becomes the segment between the two cell centres.
-- One level per zoom, cells of 4 screen pixels (512 px tiles); 6 pixels at zoom 11, or it would be no coarser than a street edge.
create table a_level as select z, 40075016.6855785 / 2^z / 512 * case when z = 11 then 6 else 4 end cell from generate_series(6, 11) z;
create temp table a_map as
  select z, edge_id, least(a, b) a, greatest(a, b) b, cell from (
    select z, e.id edge_id, cell, array[floor(st_x(st_startpoint(geom)) / cell)::int, floor(st_y(st_startpoint(geom)) / cell)::int] a,
      array[floor(st_x(st_endpoint(geom)) / cell)::int, floor(st_y(st_endpoint(geom)) / cell)::int] b
    from edges_m e cross join a_level) q where a <> b;
create table a_edges as select z, ('x' || substr(md5(z || a::text || b::text), 1, 16))::bit(64)::bigint id,
    st_setsrid(st_makeline(st_makepoint((a[1] + .5) * cell, (a[2] + .5) * cell), st_makepoint((b[1] + .5) * cell, (b[2] + .5) * cell)), 3857)::geometry(LineString,3857) geom
  from (select distinct z, a, b, cell from a_map) q;
alter table a_edges add primary key(id);
create index a_edges_geom on a_edges using gist(geom);
create index on a_map(edge_id);
analyze a_map;
create table a_route_edges as select distinct m.z::smallint z, re.track_id, ('x' || substr(md5(m.z || a::text || b::text), 1, 16))::bit(64)::bigint edge_id from route_edges re join a_map m using (edge_id);
alter table a_route_edges add primary key(track_id, z, edge_id);
create index a_route_edges_edge on a_route_edges(edge_id, track_id);
vacuum analyze;
select z, count(*) observations, count(distinct edge_id) edges from a_route_edges group by 1 order by 1;
select relname, pg_size_pretty(pg_total_relation_size(oid)) total, pg_size_pretty(pg_indexes_size(oid)) indexes, reltuples::bigint from pg_class
  where relkind = 'r' and relname in ('edges','edges_m','route_edges','b_route_edges','c_edges','c_track_edges','a_edges','a_route_edges','gpx_tracks') order by relname;
