---
name: trouver-un-parcours
description: Find a route for a Pedalons team - search the team's routes by distance, elevation, surface or place, compare climbs, otherwise ask the route generator or a retouch for proposals. Use when someone looks for a route, a loop of a given length, or asks how hard a route is.
---

# Find a route

Reading routes needs only the `read` scope; the generator tools need `content`.

1. Take the `teamSlug` from `list_teams` (never guess it).
2. Search the team's routes with `search_team_routes`: text, distance and elevation bounds, surface type,
   hilliness, or around a point (`nearLat`, `nearLon`, `nearRadius`). To search every team the person can see, use
   `search_routes`. Results are compact: ask for a small `size` and refine the filters rather than paging far.
3. Compare two or three candidates: `get_route` for distance, elevation and surface, `get_route_climbs` for the
   climbs (length, gain, average and maximum grade). Say what you compared, with the numbers the tools returned.
4. If nothing fits, ask the generator: `generate_routes` with a start point, a distance (`distanceKm`) and, if the
   person wants it, a share of unpaved roads. The same `seed` gives the same proposals; change it for new ones.
   To adjust an existing route, `retouch_route` aims at a target distance or another end.
5. The generator and the retouch return statistics only (distance, elevation, shares of team roads and unpaved),
   never a geometry, and a `fingerprint` per candidate. Show the candidates (distance, elevation, share of team
   roads, share of unpaved) and ask which one to keep. Saving counts one of the team's monthly route planner saves:
   `get_team` gives `plannerQuota` (`limit`, `used`, `resetsOn`); when `limit` is set, say how many remain. Then call
   `save_generated_route` (or `save_retouched_route` for a retouch) with the same arguments as the proposal call, the
   chosen `fingerprint` and a `name`, and read the result back with `get_route`. Never say a proposal is saved
   without the `slug` the tool returned. A retouch creates a variant and never modifies the original route.

Rules

- Never invent a route slug, coordinates or figures; quote what the tools returned.
- A route found here can go in a ride group: follow the skill `organiser-une-sortie`.
