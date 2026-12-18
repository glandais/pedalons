# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Pedalons: multi-tenant cycling team platform (rides, routes with GPX/maps, posts). Contract-first API development.

Each module has its own `CLAUDE.md` with commands, architecture, and gotchas — it loads automatically when you work with files in that directory:
[backend/](backend/CLAUDE.md) · [frontend/](frontend/CLAUDE.md) · [mobile/](mobile/CLAUDE.md) · [karoo/](karoo/CLAUDE.md) · [garmin-app/](garmin-app/CLAUDE.md)

See [docs/BRANDING.md](docs/BRANDING.md) for the brand charter — logo and icon assets, palette,
typography, components, French lexicon. **Start there**: its header maps which of the two brand
sources is authoritative over what (that file for assets, the web theme and the written charter,
`mobile/lib/core/theme/` for Flutter and the derived dark mode). The business colour code is semantic and shared by
both clients: changing it in one place only makes them diverge silently.

**Design system for `/design` and other mockups**: use the « Pédalons » Design System artifact,
https://claude.ai/artifact/JrjsweYBAcFdevAGV7guVD — a derived copy of the charter, republished from
[docs/design-system/](docs/design-system/README.md) when the sources above change (ledger `BRAND-11`).

**French copy is gender-neutral (épicène), never point médian** — web, mobile, backend e-mails and
notifications alike. Rephrase rather than agree: « Vous participez » not « Vous êtes inscrit »,
« Voulez-vous vraiment… ? » not « Êtes-vous sûr… ? », « Léa a rejoint » not « Léa s'est inscrit »,
*personnes / membres / capitaine / tout le monde* not *participants / meneur / tous*. Role names
(« Administrateur », « Organisateur ») stay as they are. Rules and lexicon: BRANDING.md §8.2 and §8.4.

## Where things are written down

| Question | Read |
|---|---|
| What's left to do, and what was deliberately ruled out | **[docs/LEDGER_NEXT.md](docs/LEDGER_NEXT.md)** — start here: a generated index, one line per entry, each linking to its file `docs/ledger/<PREFIX>/<ID>.md` |
| What was delivered, and the decisions not to undo | [docs/LEDGER_DONE.md](docs/LEDGER_DONE.md), the generated index of delivered entries; the text is in each entry's file |
| How the ledger works (entry format, commands, prefix table) | [docs/ledger/README.md](docs/ledger/README.md) |
| Product roadmap (P0 → Icebox): ideas with no ledger entry yet, nothing delivered | [docs/BACKLOG.md](docs/BACKLOG.md) |
| Notifications (event pipeline, channels, what's left) | design in [docs/plans/archive/2026-09-18-notifications.md](docs/plans/archive/2026-09-18-notifications.md) (delivered, archived); what's left is `NOTIF-1`…`NOTIF-4` and `NOTIF-11`, what shipped `NOTIF-9` and `NOTIF-12` |
| Why the mobile app / the site / the API look the way they do | [docs/plans/archive/](docs/plans/archive/) — executed plans, kept for their arbitrations |
| Security findings still open | the `SEC` section of [docs/LEDGER_NEXT.md](docs/LEDGER_NEXT.md) (context in [docs/ledger/SEC/README.md](docs/ledger/SEC/README.md)); the September 2026 audit (H/M/L/V IDs, verified controls) is archived in [docs/plans/archive/2026-09-security-audit.md](docs/plans/archive/2026-09-security-audit.md) |
| Infrastructure, CI/CD and code-quality audit (February 2026, statuses partly refreshed on 2026-09-29) — some rows still open; not the security reference | [docs/plans/2026-02-14-project-audit.md](docs/plans/2026-02-14-project-audit.md) |
| TLA+/Lean models of backend concurrency (October 2026), what each established, how to rerun them | [docs/formal/README.md](docs/formal/README.md) |
| Manual recette by a person or an agent (stable `.test` accounts, the e2e stack local or on optiplex, Chrome on the Android phone over CDP, the app on the Android phone or the iPhone) | `scripts/recette.sh` + [frontend/e2e/README.md](frontend/e2e/README.md#manual-recette-scriptsrecettesh) |
| Deployment, backups, restore (the runbook) | [docs/OPERATIONS.md](docs/OPERATIONS.md) |
| What the product does, for whom | [docs/PRODUCT_SHEET.md](docs/PRODUCT_SHEET.md) |
| Biketeam → Pédalons migration, team by team, server to server over HTTPS (contract with biketeam, operations) | [docs/plans/2026-09-22-biketeam-live-migration.md](docs/plans/2026-09-22-biketeam-live-migration.md) + [docs/MIGRATE_BIKETEAM.md](docs/MIGRATE_BIKETEAM.md) |
| Quarkus 4 + Jackson 3 migration (what changed, the JSON-compatibility settings not to undo) — delivered, in production since 2026-11-27 (ledger `API-220`, `API-221`) | [docs/plans/archive/2026-10-20-quarkus-4.md](docs/plans/archive/2026-10-20-quarkus-4.md) |
| Monetisation plan (pricing tiers, annual invoicing through Qonto, subscription tracking, per-team entitlements) — a proposal, nothing decided | [docs/plans/2026-10-17-monetisation.md](docs/plans/2026-10-17-monetisation.md) |
| Business rules of the two team plans, Essentielle (`FREE`) and Illimitée (`UNLOCKED`): what each allows, what counts, who is exempt, known gaps with their ledger IDs | [docs/OFFRES.md](docs/OFFRES.md) |
| Free-tier limits before any payment (25 members, 20 planner saves a month per team and 10 per user in the GPX tools, platform admin unlocks a team) — delivered (contract `14.2.0`–`14.5.0`), e2e still to run | [docs/plans/archive/2026-11-11-limites-offre-gratuite.md](docs/plans/archive/2026-11-11-limites-offre-gratuite.md) (ledger `BILL-10`, `BILL-11`) |
| Route generator: engine in osm-route-details (api 1.9), team overlays deposited at night, the Java search removed — lots 0 to 3 coded (contract `15.0.0`) and in production since 2026-11-16, backend tests and e2e green; France served since 2026-11-17 (engine 1.9.2, lot 6); learned taste per team and organic shapes by default since engine 1.12.0 (lot 4, `OPS-64`); OSM attractors shipped off in 1.13.0 (`OPS-65`); the planet served since engine 1.14.0 (30 s budget, `OPS-66`); off-road share and rideability bounds since engine 1.15.0 and contract `16.3.0` (lot 5, `OPS-67`); the nightly catalog (lot 7: one loop per bearing, band and type from each team's usual start, `GET …/route-generator/catalog`, contract `18.13.0`) coded on 2026-12-12, shipped off, backend tests to run, its length to measure; `SEC-52`'s list of allowed namespaces to set on the host | [docs/plans/2026-11-15-generateur-parcours-osm.md](docs/plans/2026-11-15-generateur-parcours-osm.md) + lot 3b [docs/plans/2026-11-16-generateur-parcours-osm-lot3b.md](docs/plans/2026-11-16-generateur-parcours-osm-lot3b.md) (ledger `API-207`, `API-206`, `WEB-179`, `OPS-60`, `OPS-61`, `OPS-64`, `OPS-65`, `OPS-66`, `OPS-67`, `API-215`, `WEB-197`, `SEC-52`, `WEB-312`) |
| Retouching an existing route with the generator's engine (aim at a distance, move the finish, by a local splice that leaves the rest of the route untouched) — decided on 2026-11-22; lot 0 measured the same day; delivered (`API-212`): engine osm-route-details 1.18.0 (api 1.17, `generator/routes/edit`) in production since 2026-11-24 (`OPS-69`), lot 7c (backend `GET`/`POST …/routes/{slug}/retouch`, contract `16.6.0`, and the site's « Retoucher » on a route's page, `WEB-201`), backend tests green, e2e green on 2026-11-25, seen in desktop and phone Chrome on 2026-11-29 (production recette of `WEB-201` still open); shortening via the A-to-B routing engine is `API-231` | [docs/plans/2026-11-22-retouche-parcours.md](docs/plans/2026-11-22-retouche-parcours.md) + [docs/plans/2026-11-24-retouche-parcours-lot7c.md](docs/plans/2026-11-24-retouche-parcours-lot7c.md) (ledger `API-212`, `WEB-201`, `OPS-69`, `API-231`) |
| Bike routing from A to B by the generator's engine (road, gravel, MTB; no hills; team affinity kept), offered as an option beside Stadia in the web and mobile planner — decided on 2026-11-23 (silent fallback to Stadia when the engine cannot answer); lots 1 to 5 delivered (contract `16.5.0`) and in production since 2026-11-24 with engine `1.17.1` (api 1.16: traffic knob, main roads avoided, sharp turns priced instead of refused); backend tests green, recette done, e2e green on 2026-11-25; lots 6 to 8 not started (lot 7, the retouch on the routing engine, is `API-231`) | [docs/plans/2026-11-23-itineraire-velo-osm.md](docs/plans/2026-11-23-itineraire-velo-osm.md) (ledger `API-217`, `OPS-68`, `WEB-198`, `API-231`) |
| Who may read or write a team entity (audit of 2026-11-11), and the plan to let a private team publish one by link with backend-computed permissions — delivered (contract `13.6.0`–`13.8.0`, e2e and Patrol green on 2026-11-16) | [docs/plans/archive/2026-11-11-visibilite-contenu-equipe-privee.md](docs/plans/archive/2026-11-11-visibilite-contenu-equipe-privee.md) (ledger `API-176`, `WEB-166`, `MOB-137`) |
| Map thumbnails rendered by static-map (`@versatiles/png-renderer`, one Node service per environment) instead of tileserver-gl + vcyclist: the evaluation of 2026-12-01 (3× faster, 5× less memory, faithful), the « full map or nothing » rule the service must enforce itself, the track on the BRAND-12 palette; decided on 2026-12-01 (per-environment service, 512 px, no disk tile cache); delivered on 2026-12-01 (lots 0 to 4): in staging and production, the whole fleet redrawn the same day, tileserver-gl gone from the shared stack; the service has had its own repository since 2026-12-08, the stack runs its published image (`OPS-77`) | [docs/plans/archive/2026-12-01-vignettes-versatiles.md](docs/plans/archive/2026-12-01-vignettes-versatiles.md) (ledger `OPS-72`, `API-238`, `OPS-73`, `OPS-77`) |
| How the site and the app learn that weather or HD elevation is ready, or that a ride's route changed: a single backend change event (replanning weather, user thumbnails) pushed to signed-in clients over SSE through Postgres `LISTEN/NOTIFY`, the per-screen polling then removed — decided on 2026-12-01; lots 0 to 2 delivered (backend channel, contract `16.20.0`); site and app subscribed and their polling removed (lots 3 and 4, unit tests green), e2e, Patrol and recette to do | [docs/plans/2026-12-01-evenements-de-changement.md](docs/plans/2026-12-01-evenements-de-changement.md) (ledger `MOB-209`, `API-242`, `API-243`, `OPS-74`, `WEB-248`, `MOB-210`) |
| The ride form rethought as one page, « la feuille de sortie » (start from a ride template or a recent ride, groups and their routes side by side, a route picked in a single panel, the finish as a choice of the ride with a retouch that is only ever a proposal, a draft saved as you go) — arbitrated on 2026-12-01; steps 1 to 5 coded behind the `pedalons-ride-sheet` flag (contract `16.24.0`), the defects of the review of 2026-12-03 fixed (contract `16.25.0`: the backend goes out before any mobile build), e2e green, recette to do; the notification when a route arrives is on by default since 2026-12-07 (`API-247`); the sheet is the only ride form since 2026-12-09 (`WEB-256`: the previous form, its route menu and its flag removed); mockup linked from the plan | [docs/plans/2026-12-01-feuille-de-sortie.md](docs/plans/2026-12-01-feuille-de-sortie.md) (ledger `WEB-249` to `WEB-256`, `API-244`, `API-247`) |
| One legend for route traces on the site and in the app (a « Légende » button on the map opening a panel that also holds the group or stage checkboxes, the scale above the profile, the surface breakdown on detail pages only), the slope mode coloured by the real smoothed grade everywhere, one profile tooltip for both clients, a « Profil » drawer in the app's fullscreen maps — arbitrated on 2026-12-07; lot 1 coded on `feat/legende-traces` (the real grade everywhere, the common tooltip; unit tests green, recette to do), to ship close to lot 2, which explains the colours; lot 2 coded on the site (e2e green) and in the app (unit tests green), recette to do; lot 3 (rides with several routes, trips) coded on the site (e2e green) and in the app (unit tests green), recette to do; lot 4 (the retouch's map on the site) coded, e2e green, recette to do; the planner (`WEB-285`: the trace coloured by the grade, the same legend, also in the app's embedded planner) coded, e2e green, recette done; mockup linked from the plan | [docs/plans/2026-12-07-legende-unifiee-des-traces.md](docs/plans/2026-12-07-legende-unifiee-des-traces.md) (ledger `WEB-281` to `WEB-285`, `MOB-222` to `MOB-224`) |
| Help centre for members, organizers and team admins (public pages of the site under `/aide`, Markdown in `frontend/src/pages/help/content/`, both languages required, bold reserved for interface labels; platform admin out of scope) — decided on 2026-12-08; thirty pages coded, the FAQ of `/support` folded into them, e2e green, recette to do; the fifteen pages of lot 5 (2026-12-12) still to be proofread; screenshots of the site and the app taken by `scripts/help-captures.mjs` (never by hand, pictures in Git LFS), on the first fifteen pages — a capture still to take is a `<!-- capture: … -->` mark in the text; `node scripts/help-captures.mjs check` says which are out of date (exit 1) | [docs/plans/2026-12-08-centre-d-aide.md](docs/plans/2026-12-08-centre-d-aide.md) + [frontend/e2e/help/README.md](frontend/e2e/help/README.md) (ledger `WEB-289`, `WEB-293`) |
| A ride's page with its groups chosen in place (a sticky « Tous » + one button per group bar: map layers, profile, route weather and people follow, the group's URL opens the ride on that group) — arbitrated on 2026-12-11, lots 1 to 4 coded on the site on `feat/page-sortie-groupes` (`RideGroupPage` removed, one map for every view, the comparative weather table, the phone's scrolling bar and sticky « Rejoindre », help page and `/fonctionnalites` updated; unit tests and e2e green, recette to do); the app followed on 2026-12-12 (`MOB-244`: the same bar and arrival, the view a state of the page, the group page removed; unit tests green, Patrol written not run, recette to do); mockup linked from the plan | [docs/plans/2026-12-11-page-sortie-groupes.md](docs/plans/2026-12-11-page-sortie-groupes.md) (ledger `WEB-310`, `MOB-244`) |
| Authentication moved closer to OIDC (audit of 2026-12-12, GPS devices and ICS out of scope): a token a third party can verify (stable `sub`, issuer per domain, audience, JWKS, discovery, `userinfo`), OAuth applications declared by each member with exact redirect URLs (`API-201` reopened, unregistered clients cut off), coarse scopes with a remembered consent, and a team domain that signs in on the main domain and receives a code; the main site and the mobile app keep their own sign-in — decided on 2026-12-12; lot 1 (`API-268`) coded the same day behind `PEDALONS_AUTH_JWT_OIDC_FORM` (contract `19.2.0`, two deployments of the same code, backend tests and e2e green, recette to do); lot 2 (`API-201`, `WEB-316`, `MOB-248`) coded on 2026-12-13: declared applications in `oauth_clients` (`V123`, exact `redirect_uri`, a clean cut of the sessions and codes `oauth:`), « Mes applications » on the site, contract `20.0.0`, backend tests and e2e green, Patrol to run, recette to do; lot 3 (`API-269`, `WEB-317`: a team domain signs in through the main site, `/api/auth/central/*`, `@MainSiteOnly`, sessions bound to their alias, contract `20.1.0`, `V124`) coded on 2026-12-13, backend tests and e2e green, recette to do (the first alias needs lot 1 step 2 and `SEC-61`; `MOB-251` follows); lot 4 (`API-270`, `WEB-316`, `MOB-248`, `LEGAL-31`: seven scopes crossed with the real role on every operation by `DelegatedScopeFilter`, closed by default and applied to `oauth:` sessions only, a consent remembered per client and an authorization without a screen when nothing new is asked, « Applications autorisées » on the site and in the app, contract `21.0.0`, `V125`) coded on 2026-12-14, backend tests and e2e green, Patrol to run, recette to do (a Karoo's or a Garmin's session is kept to `/api/device/**`, `SEC-62`, and a consent given for a local address never serves without a screen, `V126`); measured in production the same day (no team domain exists yet, one OAuth session alive, thirteen app versions in use); of the defects found on the way, `SEC-57` to `SEC-59` (backend tests green), `API-272` (contract `19.0.2`), `MOB-247` and `MOB-249` were fixed the same day, then `SEC-56` and `SEC-60` (contract `19.1.0`, backend tests green; for `SEC-60`, e2e green and passkey recette to do) and `MOB-250` (recette on an iPhone to do) | [docs/plans/2026-12-12-authentification-oidc.md](docs/plans/2026-12-12-authentification-oidc.md) (ledger `API-201`, `API-268` to `API-271`, `API-273`, `API-274`, `WEB-316`, `WEB-317`, `MOB-248`, `MOB-251`, `SEC-61`, `LEGAL-31`) |
| A programme of rides on several dates from one ride template (« ce modèle, ces huit dimanches »: one draft per date in a single call, numbered on from the template under a row lock, then a « dates × groupes » table of the template's upcoming rides) — lot 1 coded on 2026-12-15 (contract `21.5.0`, page `rideProgram` under the team's administration), Vitest, backend tests and e2e green, recette done on 2026-12-16; lot 2 (a route chosen from an empty cell of a draft, the least recently ridden first, site only, no contract change) coded on 2026-12-17, Vitest green, e2e green on 2026-12-18, recette to do; lot 3 (the generator's proposals « à étudier »: the night's catalog loops in the cell's panel, « Mettre au programme » creates the route and gives it to the group, nothing recorded before; site only) coded on 2026-12-18 without the user's arbitration (§8 of the plan to reread), Vitest green, e2e green on 2026-12-18, recette to do on a stack with the catalog on | [docs/plans/2026-12-15-programme-de-sorties.md](docs/plans/2026-12-15-programme-de-sorties.md) (ledger `WEB-254`) |
| A trip's page with its stages chosen in place, on the ride page's model (`WEB-310`: a « Tous » + one button per stage bar, one map, a comparative weather table, `StageDetailPage` removed), on code shared by both pages (bar, chosen view, overview map, weather table, single-child map) — planned on 2026-12-15 from an audit of the two pages, nothing coded; arbitrated the same day (a stage's own thread under its view, the bare address always on « Tous », a `tripMap` fullscreen route); lot 0, the four gaps of that audit (`WEB-324` to `WEB-327`: a one-stage trip drawn as a solo ride, a `tripMap` fullscreen route, `#meteo` followed, the page no longer waiting for the team, « GPS » on every stage card), coded on 2026-12-15, unit tests green, e2e written not run; lot 1, the shared pieces (`WEB-328`: `PublicationChildBar`, `useChildView`, `useTraceHighlight`, `OverviewMap`, `ChildWeatherTable` in `components/publication/` and `components/weather/`, the ride page unchanged), coded the same day; lot 2, the bar and the stage's view (`stage-detail` mounts `TripDetailPage`, `ChildPanel` shared with the ride, `StageDetailPage`, `ChildDetailShell` and `SiblingNav` removed, no « GPS » on stage cards), coded on 2026-12-16; lot 3, one map for every view (`MapTraces` shared with the ride, `TripOverviewMap` on `OverviewMap`, « Pente » and « Revêtement » open a stage, a trip's own route counts only without stages), and lot 4, the stages' weather table on « Tous » and the bar on a phone, coded the same day; lot 5, the help pages, their site captures and `/fonctionnalites`, the same day; unit tests, e2e and recette green on 2026-12-16; the app to follow (`MOB-261`) | [docs/plans/2026-12-15-page-voyage-etapes.md](docs/plans/2026-12-15-page-voyage-etapes.md) (ledger `WEB-324` to `WEB-329`, `MOB-261`) |
| A layer of climbs in a route page's map legend, and a climb's own detail (on the site a panel beside the map on a computer, a bottom sheet on a phone; in the app a bottom sheet, the layer in the fullscreen map's legend; `?montee=N` on both; the climb's own profile in sections of 200 to 500 m coloured by grade with the percentage written, steep stretches, figures, its surface) — decided on 2026-12-16; lots 0 to 2 coded the same day on the site and in the app, the review's defects fixed (unit tests green on both), e2e and Patrol written not run, recette to do; no API contract or backend change, two strokes and two roles added to `contracts/map-colors.yaml`; one algorithm for the sections and the steep stretches, written once with its numbered test cases (§3) | [docs/plans/2026-12-16-detail-des-montees.md](docs/plans/2026-12-16-detail-des-montees.md) (ledger `WEB-339`, `MOB-264`, `MOB-265`) |
| The climbs of a ride and a trip (the same layer and detail as a route's page on a chosen group or stage, `?montee=N` numbered in its route; « Tous » of a ride: one column per group's route, climbs in route order, a shared col in each column; « Tous » of a trip: the stages' profile end to end, then one card per stage; a click opens the group or stage on the climb) — planned on 2026-12-16 from a mockup reviewed the same day; lot 1 (the site, a chosen group or stage) coded the same day, Vitest green, e2e written not run; lot 3 (the app, groups, stages and stacked « Tous » sections) coded the same day, unit tests green, Patrol written for a solo ride and a stage only; lot 2 (the site's « Tous », help) coded the same day, Vitest green, e2e written not run, help captures to take; recette to do; mockup linked from the plan | [docs/plans/2026-12-16-montees-sorties-voyages.md](docs/plans/2026-12-16-montees-sorties-voyages.md) (ledger `WEB-340`, `MOB-266`) |
| The design brief the v2 came from (state *before* v2) | [docs/plans/archive/audit-ux/](docs/plans/archive/audit-ux/) |

### Task workflow: one file per ledger entry

Every ledger entry carries a **stable ID, `PREFIX-n`** (`API-21`, `MOB-7`, `NOTIF-9`…) and lives in
its own file, `docs/ledger/<PREFIX>/<ID>.md`, with a small frontmatter (`id`, `title`,
`status: open | done | out`, `kind` on every open entry, optional `size`, `group`, `e2e` and `recette`,
`verified` or `done` dates). The prefix
names the domain (`MOB`, `WEB`, `API`, `OPS`, `NOTIF`, `MOD`, `ISSUE`, `MIG`, `BRAND`, `SEC`, `AUD`,
`LEGAL`, `BILL` — the table and the full rules are in [docs/ledger/README.md](docs/ledger/README.md)).
`docs/LEDGER_NEXT.md` and `docs/LEDGER_DONE.md` are **generated indexes — never hand-edit them**.
References cite the **ID only**, never a title or a file: « ledger `WEB-3` » in docs,
`docs/LEDGER_*.md WEB-14` in code comments (still right: both indexes name every ID).
`grep -rn 'WEB-14'` finds the entry and everything that points at it. Read the index first, then
only the entry files you need — never the whole directory.

- **Creating a task**: `node scripts/ledger.mjs new API "Title" --priority P2 --size S` creates the file with the
  next free number of that prefix. Under « Reste à faire », name the degradation it removes and
  where it lives in the code. A large task gets its own plan in `docs/plans/` and a one-paragraph
  entry that links to it. Something deliberately **not** done gets `status: out` with its reason
  under « Écarté » — never silently dropped.
- **Resolving a task**: in the same commit as the work, set `status: done` and `done: <date>`,
  drop `verified`, `kind` and `priority`, and rewrite the text under « Livré » in the past tense, with the API version if
  the contract changed, the test that covers it, and the decisions that must not be undone. If a
  part is still open, keep `status: open` and both sections in the same file (a split into two
  subjects keeps the ID on one and takes a new number for the other).
- **`kind` is mandatory on an open entry**: `code` when the feature remains to write (its tests with
  it), `tests` when the feature is delivered and only tests remain (`e2e` must then hold a `todo` or
  `written`; `grep -l '^kind: tests' docs/ledger/*/*.md` finds them), otherwise
  what no code change can close — `recette` (to be seen by hand on a device, in a browser, on a GPS
  unit or in production), `externe` (a store, a third party, an operation outside the repository)
  or `decision`. The index lists the last three apart; don't spend a session « fixing » one, and
  drop the field with `verified` when the entry is resolved.
- **`priority` is mandatory on an open entry**: `P0` to `P3`, scale in
  [docs/ledger/README.md](docs/ledger/README.md). `new` refuses without `--priority`; a resolved or
  ruled-out entry drops it. Keep `P1` to about 15-20 % of the open entries.
- **`e2e` and `recette` say what testing remains**, as `key:state` lists: `e2e: web:green
  mobile:todo` (suites `web`/`mobile`, states `todo`/`written`/`green`), `recette: phone-web:done
  ios:todo` (surfaces `browser`, `phone-web`, `android`, `ios`, `karoo`, `garmin`, `prod`, states
  `todo`/`done`); `none` when nothing applies, absent when not judged yet. Update them in the commit
  that writes the test or does the recette; a done entry may keep `green`/`done`, never a pending
  state. Rules and index sections: [docs/ledger/README.md](docs/ledger/README.md).
- **Rereading an open entry against the code** updates its `verified` date, changed or not;
  `node scripts/ledger.mjs stale` lists the ones not reread for thirty days.
- **Always finish with `node scripts/ledger.mjs index`** and commit the two indexes with the entry;
  `node scripts/ledger.mjs check` (run by CI) fails on a stale index, a malformed entry, a dead link
  or a code comment citing an ID that does not exist.
- **IDs are never renumbered or reused**, an entry file is never deleted, and a prefix is never
  renamed; a new domain adds a row to the prefix table of `docs/ledger/README.md`.
- A plan in `docs/plans/` that is fully executed moves to `docs/plans/archive/` (with its row in the
  archive README); its leftovers become ledger entries.

Four invariants that cut across modules, each of which a plausible-looking change would break:

- **A ride group's leader is `RideGroupDto.leader`, nullable, and null is the common case** — render
  nothing, and never fall back to `createdBy` (the *ride's* creator, identical across all its
  groups). Guarded by the backend test `groupLeader_isNotTheRideCreator`.
- **An ad's position is blurred to ~1 km and the proximity probe is quantised on the same grid** —
  every client renders a **sector, never a pin**. `AdDto` carries no contact field either: messages
  go through an e-mail relay so no address ever appears in the API.
- **List lookups resolve per *page*, never per row** — `ParticipationLookup`, `CommentCountLookup`
  and `ThumbnailLookup` each take a fixed number of queries for a whole page. The
  `…QueryCountTest` classes fail if someone reintroduces a per-row query; don't disable them to make
  a build pass.
- **Member names never reach a non-member — the count only.** Anonymous, no-team and other-team callers get
  no participant, leader or author name, avatar or id (`member || platformAdmin`, resolved once per page by
  `MemberNamesVisibility`); the `…/participants` endpoints refuse them like comments. Guarded by the backend
  test `MemberNamesVisibilityResourceTest` (ledger `API-144`).

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Backend | Java 25, Quarkus 4 (4.0.1, Jackson 3), PostgreSQL 18 + PostGIS, Hibernate/Panache, Flyway |
| Frontend | TypeScript 7 (tsgo native compiler), React 19, Vite 8, Mantine UI, Zustand, React Query |
| Mobile | Flutter, Dart (see `mobile/RULES.md` for detailed guidelines) |
| Karoo | Kotlin, Jetpack Compose, karoo-ext SDK, ktor-client-karoo |
| Static map | Published image `ghcr.io/glandais/static-map`, pinned in `docker-compose.yml`, one instance per environment; source and HTTP contract in [its own repository](https://github.com/glandais/static-map) |
| Auth | Database auth with JWT (password, OTP, passkeys/WebAuthn) |
| IDs | TSID via hypersistence-tsid — `@Tsid` is `fr.pedalons.infrastructure.hibernate.Tsid` (Long internally, lowercase string in API) |
| API | OpenAPI 3.1 contract-first with code generation |

## Infrastructure

**One** stack serves both workflows on a workstation — there is no separate dev compose file.

```bash
# Backing services only, for `mvn quarkus:dev` + `pnpm dev`.
docker compose up -d

# The whole application, from the images built by ./build.sh.
docker compose --profile app up -d
```

`docker-compose.yml` **is the deployment file** — keep dev tooling out of it; what a workstation
needs on top lives in `docker-compose.local.yml`, picked up through `COMPOSE_FILE` in the local
`.env`. It is deployed as a **Docker Swarm** stack (always via `scripts/deploy.sh`) yet run by plain
`docker compose` on a workstation, so it must stay valid for both: no `profiles:` and no top-level
`name:` (they make `docker stack deploy` fail), Traefik routing labels under both `labels` and
`deploy.labels` (one YAML anchor), and no published postgres port (Swarm cannot bind the loopback).
The overlay undoes what only Swarm wants — traefik's Docker provider, its loopback port, a bridge
network (`!reset`). The overlay, its ports and the `.env` keys are described in the [README](README.md#quick-start)
([Running the full stack locally](README.md#running-the-full-stack-locally)); deployment, the shared
stack, backups and restore in [docs/OPERATIONS.md](docs/OPERATIONS.md) — read its
[Deployment](docs/OPERATIONS.md#deployment) section before touching networks or the compose files.

Five rules hold whatever the change:

- **The dev backend needs the stack's credentials**: `source scripts/dev-env.sh` before
  `mvn quarkus:dev`. It exports the postgres/MinIO values from `.env` and nothing else — Quarkus reads
  env vars above `application.properties`, so the full file would override the `%dev` bootstrap
  domain (`localhost`, the WebAuthn origin of dev passkeys).
- **End-to-end tests run on a stack of their own**: `scripts/e2e.sh` starts `tribly-e2e` (empty
  database, mail to mailpit only, ports offset so it runs beside `tribly-local`). Never point the suite at the workstation stack — see
  [frontend/e2e/README.md](frontend/e2e/README.md).
- **`ENV_NAME` names the stack** — containers, network, image tags, the Swarm stack and its
  volumes, and the postgres/minio the backup scripts look up. Keep it `tribly-local` on a workstation: a local stack called `…-prod` is
  indistinguishable from the real one in `docker ps` and to `scripts/restore.sh`.
- **A local stack must not be able to send mail.** The containers run the `%prod` Quarkus profile,
  whose only way out for mail is the SMTP relay named by `QUARKUS_MAILER_*`. A local `.env`
  therefore points it at `mailpit:1025`, with TLS and login `DISABLED`. This is not cosmetic: after a
  biketeam migration the local database holds thousands of real member addresses, and one OTP or
  team invitation is enough to reach them.
- **Deploys are rolling, start-first**: `build.sh` tags each image `${ENV_NAME}-<sha12>` (plus the
  alias `${ENV_NAME}`), `deploy.sh` deploys the checked-out commit's tag, so for about a minute the
  old and new backends share the database. A Flyway migration must therefore leave the schema usable
  by the previous release, and a scheduled job not claiming its work in the database must be
  idempotent. See [Rolling updates](docs/OPERATIONS.md#rolling-updates-and-rollback).

## Multi-Tenancy

- **Domain-based isolation**: Each HTTP domain has its own teams/users. Same email can exist on different domains.
- **Domain resolution**: `DomainResolver` extracts domain from `X-Forwarded-Host` → `Host` header → finds `Domain` entity
- **Domain entity**: Stores `domain` (hostname), `name`, `baseUrl`. WebAuthn/email settings derived from Domain.
- **All queries must filter by domainId**: Use `pedalonsQueryContext.getDomainId()` in query builders
- **Tests**: Call `dataService.getOrCreateDefaultDomain()` + `domainResolver.setDomainForTest(domain)` in setUp()

## Contract-First Workflow

**API contract**: use the `contract-first-api` skill after modifying backend REST resources or DTOs. Bump `pedalons.api.version` in `backend/src/main/resources/application.properties` with every contract change — it drives both `info.version` in the contract and `GET /api/version`.

**UI routes contract**: `contracts/routes.yaml` is the single source of truth (multi-locale path templates, deeplink/mobile flags). Edit it, then run `pnpm generate-routes` in frontend/ to regenerate `paths.generated.ts`, `paths.generated.dart`, the apple-app-site-association file, and the deeplink section of `AndroidManifest.xml`. Never hand-edit those. See [docs/APP_LINKS.md](docs/APP_LINKS.md).

**Business colour code**: `contracts/brand-colors.yaml` (enum value → colour family, fallback gradients) is its single source. Edit it, then run `pnpm generate-brand-colors` in frontend/ to regenerate `frontend/src/lib/badgeColors.generated.ts` and `mobile/lib/core/theme/enum_colors.generated.dart`. Never hand-edit those, and never add a local colour table for an enum in a component. See [docs/BRANDING.md](docs/BRANDING.md) §3.6.

**Trace palette** (route lines on every map, their casing, the surface, wind and slope colours): `contracts/map-colors.yaml` is its single source — one palette per **basemap tone** (light or dark, read from the basemap on screen, never from the theme), an opaque casing under every trace, `multiTrack` of 7 colours then dashed. Edit it, then run `pnpm generate-map-colors` in frontend/ to regenerate `frontend/src/lib/mapColors.generated.ts`, `mobile/lib/core/theme/map_colors.generated.dart` and `contracts/static-map-colors.generated.ts` (the thumbnails' copy, to carry over to [glandais/static-map](https://github.com/glandais/static-map) as `src/mapColors.generated.ts`, then release and pin, ledger `OPS-77`; CI fails on a stale one; `node scripts/check-map-colors.mjs` checks legibility on every basemap). Never hand-edit those, never write a trace colour or width in a component or a widget: web `useMapPalette()` / `TraceLayers` / `TraceSwatch`, mobile `MapPalette.of(tone)` with the `tone` of `ResolvedMapStyle` passed to every `PdlMap` and `PdlMapHero`. Map and swatches follow the basemap, charts (elevation profile, wind band) follow the theme. See [docs/BRANDING.md](docs/BRANDING.md) §3.7.

## Formatting

```bash
./format.sh                        # format every module
./format.sh mobile                 # or one module: backend|frontend|mobile|karoo|garmin-app
```

Every module has an auto-formatter (Spotless/google-java-format, Prettier, `dart format`, Spotless/ktfmt,
prettier-plugin-monkeyc). `format.sh` fails loudly if a toolchain is missing rather than skipping a module.

- **Don't spend effort on formatting** — never hand-align code, reflow lines, or reorder imports for style, and
  don't raise formatting nits in reviews. Write code naturally and let the formatters decide.
- **Always run `./format.sh` before any commit**, and include its output in that commit.

## Critical Prohibitions

- **Never run backend tests yourself** — give instructions to the user instead. You're bad at fixing tests from test outcomes.

## Dev URLs

| Service | URL |
|---------|-----|
| Backend API | http://localhost:8080/api |
| Swagger UI | http://localhost:8080/q/swagger-ui |
| Frontend | https://localhost:5173 (needs the [mkcert certificates](frontend/README.md#https-setup-required-for-webauthnpasskeys) — without them it falls back to http and dev passkeys fail) |
