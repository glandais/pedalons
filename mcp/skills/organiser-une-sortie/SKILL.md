---
name: organiser-une-sortie
description: Plan a team ride in Pedalons - start from a ride template or a recent ride, set the groups, give each group a route, save a draft, then publish only when the person agrees. Use when someone asks to organise, schedule or create a ride.
---

# Organise a ride

Needs the `content` scope. A call may open the browser to ask the person for it. If it answers that
the scope is missing, tell them to sign in again with `npx @glandais/pedalons-mcp login --scope content` (or to reconnect the server, over HTTP).

1. Find the team with `list_teams`: it lists public teams the person has not joined too, so use `minRole=MEMBER`
   (or the `role` field, absent without membership) to keep their own. Never guess a `teamSlug`; if the person
   belongs to several teams, ask which.
2. Pick a starting point. Prefer a ride template: `list_ride_templates`, then `get_ride_template` for its groups and
   times. A template group may keep a route and a leader: copy its `routeSlug`, and its `leader.id` as `leaderId`,
   onto the ride's group. `routeUnavailable` or `leaderUnavailable` says the one it kept can no longer be used:
   tell the person. Otherwise copy a recent ride: `list_team_publications` with `when=PAST`, then `get_ride`.
3. Ask for what is missing: date and time, name, meeting point and finish (`list_team_places` gives `startPlaceId`
   and `endPlaceId`; for a new one, `search_address`, `locate_address`, then `create_place` once the person agrees),
   and the groups (name, average speed, maximum number of participants). Settle the finish now:
   the routes of step 4 depend on it.
4. Give each group that has no route one. Look in the team first with `search_team_routes` (distance, elevation, surface bounds, or
   a point with `nearLat`, `nearLon`, `nearRadius`) and check the candidate with `get_route` or `get_route_climbs`.
   Use the `slug` it returns as the group's `routeSlug`. If nothing fits, follow the skill `trouver-un-parcours`.
   When a route is saved from the generator (`save_generated_route`), use the returned `slug` as `routeSlug`, with
   `visibility` TEAM when the ride is TEAM. Warn the person before saving: it counts one of the team's route
   planner saves, and no tool deletes a route. Agree on every group's route first, then save each one once.
5. Show the person the plan in a few lines (name, date, each group with its route and distance) and ask for
   agreement before writing.
6. Save it with `create_ride` and `status=DRAFT`. A draft warns nobody. Give the person the `webUrl` of the answer.
7. Publish with `set_ride_status` only when the person explicitly asks for it: the team is then informed.
   To announce it in writing, follow the skill `annoncer-une-sortie`.

Rules

- Never invent a slug, a group id or a place id: take them from the tools above.
- A group's `leader` is often null. That is normal: show nothing, never replace it by the ride's creator.
- To change an existing ride: `get_ride`, then `update_ride` with name, media (`markdown` only), dateTime, status,
  visibility, ALL the groups with their `id`, and the `version` read as `expectedVersion`. What you leave out of a
  field stays as it is (places, leaders, routes, files); `null` clears it. A group left out of the body is removed
  with its participants. Dates go as wall times without Z (2026-12-27T09:00:00), in the ride's `timezone`.
  A line `::asset{id="..."}` in the markdown is a picture: copy it unchanged, removing it deletes the picture.
  On a version conflict, read the ride again and redo the change.
- Cancelling (`set_ride_status` to `CANCELLED`) warns everybody who signed up: do it only on an explicit request.
- Several dates from one template: use the skill `programme-de-sorties`.
