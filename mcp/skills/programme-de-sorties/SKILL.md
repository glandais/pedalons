---
name: programme-de-sorties
description: Create the same ride on several dates from a Pedalons ride template as drafts, then review the dates by groups table and assign routes. Use when someone wants a series of rides, a weekly or monthly programme, or several dates at once.
---

# A programme of rides

Needs the `content` scope.

1. `list_teams` for the `teamSlug` (`minRole=MEMBER` keeps the person's own teams), then `list_ride_templates` and `get_ride_template`: show the person the
   template's groups and times and check it is the right one. Each draft gets a copy of the route and the leader a
   group keeps; say which groups have `routeUnavailable` or `leaderUnavailable`, those are left empty.
2. Agree the list of dates and the start time of each. Check them against the calendar the person gave you: weekday
   and year matter, and do not invent a date.
3. Create the drafts in one call with `create_rides_from_template` (`dateTimes`, one entry per date). Drafts are not
   announced: nobody is warned until a ride is published. Only if the person asks for a scheduled publication, agree
   the number of days before each ride (0 to 30) and the time, and send `publication` (`daysBefore`, `time`): each
   ride then publishes itself and warns the team at that moment. Read `publishAt` in the answer (a UTC instant:
   convert it to the ride's `timezone`) and name the rides left without one.
4. Read the result with `list_team_publications` (`when=UPCOMING`, `withoutRoute=true` shows what still lacks a route)
   and `get_ride` for one ride. Present a table of dates by groups: each cell is the route, or empty.
5. Fill only the empty cells, one by one: find a route with `search_team_routes` (see the skill `trouver-un-parcours`, which also saves a generated route), then
   `get_ride`, then `update_ride` with name, media (`markdown` only, keeping every line `::asset{id="..."}`),
   `dateTime` as a wall time without Z in the ride's `timezone` (get_ride gives a UTC instant: convert it), status,
   visibility, ALL the groups with their `id`, the `routeSlug` on the group to fill, and the `version` read as
   `expectedVersion`. The rest stays as it is. Several cells of the same ride are one `update_ride`.
6. Publish a ride with `set_ride_status` only when the person asks for it, ride by ride or all at once as they say.

Rules

- Never publish, schedule a publication or cancel on your own initiative: those warn the team.
- After each `update_ride`, use the version it returns for the next change of the same ride.
