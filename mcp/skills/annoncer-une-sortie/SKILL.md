---
name: annoncer-une-sortie
description: Write the announcement of a ride, a trip or a post for a French-speaking Pedalons team, in gender-neutral French without median dot, then save it as a draft post. Use when someone asks to announce, advertise or write up a ride in French.
---

# Announce a ride

Needs the `content` scope to save the post; writing the text needs none.

1. Read the facts first: `get_ride` or `get_trip` (date, time, groups, meeting point, distance, elevation, route).
   `get_ride_weather` if a forecast helps. Use only what the tools returned.
2. Write the text in French that is gender-neutral (épicène). Never use the median dot (no « inscrit·e·s »).
   Rephrase instead of agreeing:
   - « Vous participez », not « Vous êtes inscrit ».
   - « Voulez-vous vraiment… ? », not « Êtes-vous sûr… ? ».
   - « Léa a rejoint la sortie », not « Léa s'est inscrit ».
   - Say *personnes*, *membres*, *capitaine*, *inscriptions*, *tout le monde* (not « tous »), not
     *participants* or *meneur*.
   - « Membre depuis mars 2024 », not « Inscrit depuis ».
   - Role names stay as they are: « Administrateur », « Organisateur ».
3. Keep it short: what, when, where, how far and how steep, which groups, how to sign up (« Je participe »).
   Quote figures exactly as the tools gave them.
   End with the ride's or trip's `webUrl` (given by `get_ride` and `get_trip`) so that readers can open it.
4. Show the text to the person and ask for agreement.
5. Save it with `create_post` and `status=DRAFT` (the body is `media.markdown`). A draft warns nobody. Publish
   with `set_post_status` only when the person asks. To correct the text, `update_post` with name, `media.markdown`,
   dateTime, status and visibility read by `get_post`, keeping every line `::asset{id="..."}` of the markdown: it is a
   picture.

Rules

- Write the post in the person's name only on their request; never publish or comment (`comment_on_ride`) unasked.
- Another language than French is not covered by these rules: follow what the person asks.
