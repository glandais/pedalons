---
name: ma-semaine
description: Summarise the week of a Pedalons member - the rides and trips coming up, where they take part, the weather and what changed. Use when someone asks what they ride this week, what is coming, or for the forecast of their rides.
---

# My week

Needs only the `read` scope; nothing here writes.

1. `list_my_participations` gives the rides and trips the person takes part in, soonest first. For everything the
   person could join, `list_publications` with `when=UPCOMING`.
2. For each ride of the period, `get_ride`: time and place per group, route distance and elevation, the group the
   person is in. A group's `leader` may be null: that is normal, say nothing about it.
3. Weather: `get_ride_weather` for a ride. If its status says the forecast is not ready or out of date, wait a few
   seconds and call again once. For a point and a time, `get_departure_weather`.
4. What changed: compare with what the person told you before, and `list_ride_comments` for the latest comments.
   Do not claim a change you cannot see in the tool results.
5. Present a short chronological list: day, time, name, group, distance, elevation, weather. Free places left are
   worth a line when a group is nearly full.

Rules

- To join or leave a group, use `join_ride_group`, `leave_ride_group` or `switch_ride_group` (scope `participate`),
  and only when the person asks.
- Only members of a team see participants' names; others get counts. Do not try to work around it.
