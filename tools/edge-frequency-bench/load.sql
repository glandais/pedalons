-- usage: psql -d DB -v dir=/abs/path/to/work/hi -f load.sql, on a copy of a database holding the repository's migrations
\set ON_ERROR_STOP 1
\timing on
select setseed(0.42);
insert into domains(id,active,deleted,single_team,created_at,updated_at,domain,name,base_url) values (1,true,false,false,now(),now(),'bench.test','Bench','https://bench.test');
insert into users(id,deleted,email_verified,created_at,created_by_id,domain_id,updated_at,display_name,email) values (1,false,true,now(),1,1,now(),'Membre','m@bench.test');
insert into teams(id,deleted,enable_ads,enable_trips,created_at,created_by_id,domain_id,updated_at,visibility,name,slug)
  select i,false,false,true,now(),1,1,now(),'PUBLIC','Equipe '||i,'equipe-'||i from generate_series(1,10) i;
insert into user_teams(id,created_at,created_by_id,joined_at,team_id,updated_at,user_id,role) select i,now(),1,now(),i,now(),1,'MEMBER' from generate_series(1,2) i;
create temp table t(id bigint, team bigint, len real, geom geometry(LineString,4326));
\set cmd '\\copy t from ' :dir '/tracks.csv delimiter ''|'''
:cmd
insert into team_entities(deleted,distance,elevation_gain,elevation_loss,hilliness,entity_type,created_at,created_by_id,date_time,id,team_id,updated_at,status,visibility,name,slug,markdown,timezone,surface_type)
  select false,len,500,500,8,2,now(),1,now()-random()*interval '1500 days',id,team,now(),'PUBLISHED',case when random()<.5 then 'PUBLIC' else 'TEAM' end,'Parcours '||id,'parcours-'||id,'','Europe/Paris','ROAD' from t;
insert into gpx_tracks(distance,elevation_gain,elevation_loss,created_at,created_by_id,id,route_id,updated_at,name,climbs,geometry,track_points)
  select len,500,500,now(),1,id,id,now(),'Parcours '||id,'[]',geom,'[]' from t;
-- the tables SPEC.md proposes; edges_m is the same one stored in Web Mercator
create table edges(id bigint primary key, geom geometry(LineString,4326) not null);
\set cmd '\\copy edges from ' :dir '/edges.csv delimiter ''|'''
:cmd
create index edges_geom on edges using gist(geom);
create table edges_m as select id, st_transform(geom,3857)::geometry(LineString,3857) geom from edges;
alter table edges_m add primary key(id);
create index edges_m_geom on edges_m using gist(geom);
create table route_edges(track_id bigint not null, edge_id bigint not null);
\set cmd '\\copy route_edges from ' :dir '/observations.csv delimiter ''|'''
:cmd
alter table route_edges add primary key(track_id, edge_id);
create index route_edges_edge on route_edges(edge_id, track_id);
alter table route_edges add foreign key(track_id) references gpx_tracks(id) on delete cascade;
vacuum analyze;
