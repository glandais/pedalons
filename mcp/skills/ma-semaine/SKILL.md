---
name: ma-semaine
description: Summarise the week of a Pedalons member - the rides and trips coming up, where they take part, the weather and what changed. Use when someone asks what they ride this week, what is coming, or for the forecast of their rides.
---

# My week

Needs only the `read` scope; nothing here writes.

1. For the rides and trips the person takes part in, `list_publications` with `when=UPCOMING` and
   `participating=true`, soonest first: it includes what is already under way (a ride this morning, day 3 of a
   trip). `list_my_participations` is oldest first and past ones included, and its `from` filters on the start:
   `from=now` would leave out what has already started, so give it a `from` early enough (an instant with Z:
   2026-12-27T00:00:00Z) and a `to` (the end of the period). For everything the person could join, `list_publications`
   with `when=UPCOMING` alone.
2. For each ride of the period, `get_ride`: time and place per group, route distance and elevation, the group the
   person is in. A group's `leader` may be null: that is normal, say nothing about it.
3. Weather: `get_ride_weather` for a ride, `get_trip_weather` for a trip. If its status says the forecast is not ready or out of date, wait a few
   seconds and call again once. For a point and a time, `get_departure_weather`.
4. What changed: `list_my_notifications` (what was published, moved or cancelled, and replies), and
   `list_ride_comments` or `list_trip_comments` for the latest comments.
   Do not claim a change you cannot see in the tool results.
5. Present a short chronological list: day, time, name, group, distance, elevation, weather, and the `webUrl` of
   each ride or trip as a link. Free places left are worth a line when a group is nearly full.

Rules

- To join or leave a group, use `join_ride_group`, `leave_ride_group` or `switch_ride_group` (scope `participate`),
  and only when the person asks.
- Only members of a team may list its participants. Do not try to work around it.
