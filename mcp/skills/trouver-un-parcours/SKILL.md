---
name: trouver-un-parcours
description: Find a route for a Pedalons team - search the team's routes by distance, elevation, surface or place, compare climbs, otherwise ask the route generator or a retouch for proposals. Use when someone looks for a route, a loop of a given length, or asks how hard a route is.
---

# Find a route

Reading routes needs only the `read` scope; the generator tools need `content`.

1. Take the `teamSlug` from `list_teams` (never guess it; public teams the person has not joined are listed too).
2. Search the team's routes with `search_team_routes`: text, distance and elevation bounds, surface type,
   hilliness, tags (`list_team_tags`), or around a point (`nearLat`, `nearLon`, `nearRadius`). For an address or a
   town, `search_address` then `locate_address` on the one result that fits (scope `content`) gives the point. To search every team the person can see, use
   `search_routes`. Results are compact: ask for a small `size` and refine the filters rather than paging far.
3. Compare two or three candidates: `get_route` for distance, elevation and surface, `get_route_climbs` for the
   climbs (length, gain, average and maximum grade). `get_route_usages` tells when the team rode it. Say what you compared, with the numbers the tools returned.
4. If nothing fits, ask the generator. First settle the start, the finish, the distance and the surface: ask where the
   ride ends when nothing says so (a café, another meeting point), and look at `endPlace` of the ride or its template.
   Then `generate_routes` with the start point, `end` when the finish is elsewhere, `distanceKm` and, if the person
   wants it, a share of unpaved roads. Change the `seed` for other proposals; the same one usually, not always, gives
   the same proposals.
   `retouch_route` is for a route the team already has: it aims at a target distance or another end. Do not save a
   generated route in order to retouch it: generate again with the right arguments.
5. The generator and the retouch return statistics only (distance, elevation, shares of team roads and unpaved),
   never a geometry, and a `fingerprint` per candidate. Show the candidates (distance, elevation, share of team
   roads, share of unpaved) and ask which one to keep. Saving counts one of the team's monthly route planner saves:
   `get_team` gives `plannerQuota` (`limit`, `used`, `resetsOn`); when `limit` is set, say how many remain. Then call
   `save_generated_route` (or `save_retouched_route` for a retouch) with the same arguments as the proposal call, the
   chosen `fingerprint` and a `name`, and read the result back with `get_route`. Never say a proposal is saved
   without the `slug` the tool returned. A retouch creates a variant and never modifies the original route.
6. Save once, at the end: no tool deletes a route, and every one saved stays in the team's list. For several groups,
   agree on all the routes before saving the first. If a saved route is replaced all the same, name the unused one so
   that the person can delete it on the website.

Rules

- Never invent a route slug, coordinates (use `locate_address` or `list_team_places`) or figures; quote what the tools returned.
- A route found here can go in a ride group: follow the skill `organiser-une-sortie`.
