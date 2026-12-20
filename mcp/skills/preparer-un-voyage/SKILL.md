---
name: preparer-un-voyage
description: Prepare a multi-day trip in Pedalons - stages that follow the departure, a route for each stage, total distance and elevation, saved as a draft. Use when someone plans a trip, a tour or a several-day ride.
---

# Prepare a trip

Needs the `content` scope.

1. `list_teams` for the `teamSlug` (never guess it; `minRole=MEMBER` keeps the person's own teams, public teams
   they have not joined are listed too). Ask for the departure date, the number of stages and the place
   each night.
2. For each stage find a route with `search_team_routes` or `search_routes` (see the skill `trouver-un-parcours`),
   and read it with `get_route` and `get_route_climbs`. Stages must follow one another: a stage starts where the
   previous one ended. Tell the person if a route does not. If no route suits a stage, call `generate_routes` with
   `start` at the end of the previous stage and `end` at the night's place (one way), then `save_generated_route`
   once the person has chosen, then `get_route` (see the skill `trouver-un-parcours`).
   The position of a town or an address comes from `search_address` then `locate_address`. A night's place the team will
   reuse can be added with `create_place`, if the person agrees.
3. Add up the distance and the elevation gain of all the stages from the figures the tools returned, and show a
   table: stage, date, route, distance, elevation. Say that the sums are yours.
4. After agreement, `create_trip` with `status=DRAFT`: a draft warns nobody. The answer carries the `webUrl` of the
   trip: give it to the person. Stages are in `stages[]` (`get_trip`).
5. To change a trip: `get_trip`, then `update_trip` with name, media (`markdown` only), dateTime, status,
   visibility, ALL the stages (with their `id`; a stage without id is new) and the `version` read as
   `expectedVersion`. What you leave out of a field stays as it is (routes, places, files); `null` clears it. A
   stage left out of the body is removed. Dates go as wall times without Z (2026-07-12T08:00:00): each stage's
   `dateTime` in that stage's own `timezone` (`stages[].timezone`, which can differ from the trip's when it crosses
   zones), `publishAt` in the trip's `timezone`. A line `::asset{id="..."}` in a markdown is a picture: copy it
   unchanged, removing it deletes the picture.
6. Publish with `set_trip_status` only when the person explicitly asks: the team is then informed.

Rules

- Never invent a slug, a date or a distance.
- Weather: `get_trip_weather` gives each stage of a published trip its own status; for a draft, use
  `get_departure_weather` with the stage's start point and time.
- To announce the trip in writing, follow the skill `annoncer-une-sortie`.
