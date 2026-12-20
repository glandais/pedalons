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
   never a geometry. Saving a proposal as a route is not possible from here yet: tell the person to open the route
   generator on the Pedalons website to keep one. Never claim a proposal was saved.

Rules

- Never invent a route slug, coordinates or figures; quote what the tools returned.
- A route found here can go in a ride group: follow the skill `organiser-une-sortie`.
