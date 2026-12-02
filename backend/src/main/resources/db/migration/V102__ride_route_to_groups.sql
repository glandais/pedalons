-- A ride no longer has a route of its own: only its groups do (Ride.route is unmapped; the
-- team_entities.route_id column stays, trips still use it). Each group without a route takes its
-- ride's, which it rode until now through the fallback (publication end, weather, GPS sync, devices):
-- what a group rides does not change. A ride without any group loses the link. Rolling deploy: the
-- previous release reads ride.route as null and the groups' routes as they now are, which is the very
-- state this release writes.
update ride_groups g
   set route_id = e.route_id
  from team_entities e
 where g.ride_id = e.id and e.entity_type = 1 and e.route_id is not null and g.route_id is null;

-- A ride whose groups all ride routes of their own still shows its former route on its map
-- thumbnail: put it back behind the current drawing so that ThumbnailBackfill redraws it from its
-- groups' routes alone (the update of ThumbnailBackfillRepository.markBehind). A ride without any
-- group keeps the picture it has, there is nothing to draw it from.
update team_entities e
   set thumbnail_version = null, thumbnail_attempts = 0, thumbnail_retry_at = null
 where e.entity_type = 1 and e.route_id is not null
   and exists (select 1 from ride_groups g where g.ride_id = e.id)
   and not exists (select 1 from ride_groups g where g.ride_id = e.id and g.route_id = e.route_id);

update team_entities set route_id = null where entity_type = 1 and route_id is not null;
