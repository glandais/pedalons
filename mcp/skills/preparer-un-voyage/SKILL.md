---
name: preparer-un-voyage
description: Prepare a multi-day trip in Pedalons - stages that follow the departure, a route for each stage, total distance and elevation, saved as a draft. Use when someone plans a trip, a tour or a several-day ride.
---

# Prepare a trip

Needs the `content` scope.

1. `list_teams` for the `teamSlug` (never guess it). Ask for the departure date, the number of stages and the place
   each night.
2. For each stage find a route with `search_team_routes` or `search_routes` (see the skill `trouver-un-parcours`),
   and read it with `get_route` and `get_route_climbs`. Stages must follow one another: a stage starts where the
   previous one ended. Tell the person if a route does not. If no route suits a stage, call `generate_routes` with
   `start` at the end of the previous stage and `end` at the night's place (one way), then `save_generated_route`
   once the person has chosen, then `get_route` (see the skill `trouver-un-parcours`).
3. Add up the distance and the elevation gain of all the stages from the figures the tools returned, and show a
   table: stage, date, route, distance, elevation. Say that the sums are yours.
4. After agreement, `create_trip` with `status=DRAFT`: a draft warns nobody. Read it back with `get_trip`
   (stages are in `stages[]`).
5. To change a trip: `get_trip`, change what was asked, `update_trip` with the whole trip and the `version` read as
   `expectedVersion`. A stage left out of the body is removed.
6. Publishing is the person's decision: do it only when they explicitly ask.

Rules

- Never invent a slug, a date or a distance.
- The weather of a stage is not a trip tool: use `get_departure_weather` with the stage's start point and time.
- To announce the trip in writing, follow the skill `annoncer-une-sortie`.
