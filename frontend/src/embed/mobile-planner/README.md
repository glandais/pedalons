# Route planner embedded in the mobile app

The site's route planner — its touch fullscreen editor — as a page the Flutter app shows in a
fullscreen WebView. Ledger `WEB-183` (this side) and `MOB-170` (the app); plan
[`docs/plans/archive/2026-11-15-planificateur-parcours-mobile.md`](../../../../docs/plans/archive/2026-11-15-planificateur-parcours-mobile.md).

```bash
pnpm build:mobile-planner     # → mobile/assets/planner/{index.html, planner.js, planner.css, worker-src.js}
pnpm dev:mobile-planner       # the built page in a desktop browser, with a fake bridge (see below)
```

The output is committed. **Rebuild it after any change to the planner** (`components/planner/`,
`hooks/useRoutePlanner.ts`, `lib/planner*.ts`, the map components, the catalogues).

`mobile/check.sh` fails on a stale bundle: the build writes `mobile/tool/planner_bundle.sha256`,
the SHA-256 of every source file of ours that went into the bundle (the module graph, generated
`api/dto` included), of the config, of the page and of the files built, and the check compares
them with the tree (`shasum -a 256 -c`). Hashes, not dates: a checkout does not keep dates. A
dependency bump alone (`node_modules`) is not seen.

## What is shared with the site

Everything but the host. `PlannerApp.tsx` renders the same pieces as the site's form field
(`components/planner/RoutePlannerField.tsx`):

| Piece                    | Role                                                                                                           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `useRoutePlanner`        | The planner's state                                                                                            |
| `usePlannerEditing`      | What happens around the map: route point form, profile hover, clear and remove with their « undo », GPX import |
| `PlannerTouchFullscreen` | The touch fullscreen: toolbar, elevation strip, bottom bar                                                     |
| `PlannerEditingDialogs`  | Replace-or-append choice of an import, route point form                                                        |
| `RoutePlanner`           | The map                                                                                                        |
| `lib/plannerSubmit.ts`   | The rule of what is saved (`done.payload`)                                                                     |

Three things differ, each injected rather than forked:

- **Network** — `lib/plannerTransport.ts`. The site sends the planner's calls (route, elevation, line fitting, GPX import, engines on offer) with the
  generated client; this page calls `setPlannerTransport(bridgeTransport)` and they become bridge
  messages. Any other call of the site's client is refused before it leaves (`main.tsx`).
- **Search and « Me localiser »** — `components/planner/plannerMapControls.ts`. The site's search
  box calls Stadia Maps from the browser and its locate button reads the browser's geolocation; a
  page loaded from a file can do neither. `BridgeMapControls.tsx` provides a search on
  `/api/geocode/*` and a locate button that asks the app.
- **Basemaps** — the site reads the list from `GET /api/config` and lets MapLibre fetch each style;
  here `load` carries the list, with the style **documents** for the ones our API serves
  (`styles.ts`).

## Constraints of the page

Loaded with `loadFlutterAsset`: `file://`, origin `null`, no cookie, no token, no base URL.

- **One classic script.** A module loaded from `file://` is refused by Android's WebView. The build
  is a single IIFE, so every lazy `import()` is inlined: one import of the router or of the route
  table would bring the whole site in. `vite.mobile-planner.config.ts` aliases the two known paths
  to stubs (`stubs/`) and **fails the build** if a page, the router or Firebase gets in.
- **MapLibre's worker is a Blob.** A worker URL cannot be loaded from `file://`: the build copies
  the worker's source into `worker-src.js`, which `main.tsx` turns into a Blob URL.
- **No request to our API.** `/api/*` sends no CORS header for origin `null`. Tiles and styles on
  third-party hosts are fetched by the page directly.
- **`localStorage` may be missing** (DOM storage off): `storageShim.ts` falls back to memory.

## Bridge protocol

JSON both ways. The page posts strings on the `PedalonsBridge` JavaScript channel
(`window.PedalonsBridge.postMessage(json)`); Flutter calls `window.pedalonsPlanner.<method>(<json>)`
with `runJavaScript`. Types: `bridge.ts`.

### Flutter → page

| Call                                          | When                                                                                                                                                                                                                                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `load(input)`                                 | After `ready`. A second call starts over on a fresh state.                                                                                                                                                                                                                            |
| `response({ id, status, body, retryAfter? })` | Answers a `request`.                                                                                                                                                                                                                                                                  |
| `gpx({ name, base64, id? } \| null)`          | Answers `pickGpx`; `null` when the picker was left or the file refused by the app. `id` is the app's name for the file it kept: `done` gives it back.                                                                                                                                 |
| `position({ lng, lat } \| null)`              | Answers `locate`; `null` when there is no position.                                                                                                                                                                                                                                   |
| `test({ place?, done? })`                     | **Test only**, inert unless `load` carried `testCommands: true`: places the points of `place` (`{ lng, lat }[]`) one after the other as straight lines — no touch on the map, no routing request —, then, with `done: true`, does what « Terminer » does. For the app's Patrol suite. |

`load` input:

| Field                           |                                                                                                                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `state?`                        | `PlannerState` of the route (`GET …/planner-state`). Wins over `track`.                                                                                                                                                               |
| `track?`                        | `[lng, lat, ele, dist][]` of the route; frames the map, and is what opens when there is no `state`.                                                                                                                                   |
| `ascend?`                       | D+ (m) stored for `track`.                                                                                                                                                                                                            |
| `waypoints?`, `waypointsTotal?` | `WaypointDto[]` of the route and the length (m) stored with them.                                                                                                                                                                     |
| `routeName?`                    | Toolbar title.                                                                                                                                                                                                                        |
| `teamSlug?`                     | Sent with every routing call. Absent for a GPX preview of the GPX tools (no team, personal quota, MOB-178).                                                                                                                          |
| `teamLocation?`                 | `[lng, lat]`: where the map opens without a track.                                                                                                                                                                                    |
| `create?`                       | `true`: the route does not exist yet, the whole drawing is sent. `false`: an untouched track sends nothing. Default: `true` when neither `state` nor `track` is given. **Pass it explicitly when reopening a drawing not saved yet.** |
| `styles`                        | The basemaps of `ConfigDto.mapStyles`. For an entry whose `url` is on our API, replace `url` by `style` (the document, object or JSON text); same for `darkVariant` → `darkStyle`. Third-party URLs stay as they are.                 |
| `terrain?`                      | `ConfigDto.terrain`; absent, the relief switches are hidden.                                                                                                                                                                          |
| `defaultCenter?`                | `ConfigDto.defaultCenter`: where the map opens with neither track nor team location.                                                                                                                                                  |
| `theme`                         | `'light'` or `'dark'`.                                                                                                                                                                                                                |
| `locale`                        | `'fr'` or `'en'` (anything else: French).                                                                                                                                                                                             |
| `units`                         | `'METRIC'` or `'IMPERIAL'`.                                                                                                                                                                                                           |
| `quota?`                        | Accepted, not read: the app disables its own entry point when the quota is spent.                                                                                                                                                     |
| `generated?`                    | `{ polyline, name }`: a proposal of the route generator (`GeneratedRouteDto.polyline`, precision 6), imported on load as the site imports one (a replacing import that keeps no file, its sources marked `generated`), so « Terminer » sends the planner state. On a creation (`create: true`, MOB-154), or over an existing route's `state`, whose track it replaces without asking (a retouch, MOB-185). |
| `locate?` | `true` draws « Me localiser », which sends `locate`. Absent or false, no button: the app passes it only once its store declarations cover that use of the position. |
| `testCommands?`                 | `true` enables `window.pedalonsPlanner.test` (the app's Patrol suite). Never set by the app outside a test.                                                                                                                           |

`response`: `status` is the HTTP status, `0` when no answer came (network down, path refused by
the app). `body` is the decoded JSON or its text. `retryAfter` is the `Retry-After` header in
seconds, when present. An error status is turned into the errors the site's client throws
(`ApiClientError` with the API's `code`, else an axios error with the status), so the planner's
messages by code (`lib/plannerErrors.ts`, `lib/plannerQuota.ts`) are the site's.

### Page → Flutter

| Message                                                                | Flutter does                                                                                                                                           |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `{ type: 'ready' }`                                                    | Calls `load`.                                                                                                                                          |
| `{ type: 'request', id, method, path, body? }`                         | Sends it with its own HTTP client and answers with `response`.                                                                                         |
| `{ type: 'cancel', id }`                                               | Cancels that request; no `response` is expected (a late one is dropped).                                                                               |
| `{ type: 'pickGpx' }`                                                  | Opens the file picker, keeps the file, answers with `gpx`.                                                                                             |
| `{ type: 'locate' }`                                                   | Answers with `position`.                                                                                                                               |
| `{ type: 'busy', busy }`                                               | A calculation is in flight: nothing to save yet.                                                                                                       |
| `{ type: 'dirty', dirty, pending }`                                    | `dirty`: anything changed since `load` — what a « leave without saving? » asks about. `pending`: anything changed since the last `done` (since `load` before the first) — what the form does not have yet. |
| `{ type: 'quotaRefused', scope, limit, current, resetsOn, teamName? }` | A calculation was refused with `PLANNER_QUOTA_REACHED`: open the quota dialog, read the team again. The page shows the refusal in its status line too. |
| `{ type: 'done', payload, stats, dirty, nameSuggestion?, notice? }`    | « Terminer »: close the screen, hand the result to the form. Not sent while `busy`.                                                                    |
| `{ type: 'close', dirty, pending }`                                    | The back arrow: leave without a result. The page asks nothing; confirming is the app's.                                                                |
| `{ type: 'error', message }`                                           | An uncaught failure of the page, for the app's log.                                                                                                    |

`request` is only ever one of:

| `method` `path`               | `body`                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `POST /api/router`            | `RouterRequest`                                                                                                    |
| `POST /api/router/elevation`  | `LineElevationRequest`                                                                                             |
| `POST /api/router/match`      | `RouteMatchRequest` (reversing a route, WEB-350)                                                                   |
| `POST /api/router/import-gpx` | `{ multipart: { fields: { teamSlug? }, file: { name, base64, contentType } } }` — the file part is named `gpxFile` |
| `GET /api/router/engines[?teamSlug=…]` | —                                                                                                  |
| `GET /api/geocode/search?q=…` | —                                                                                                                  |
| `GET /api/geocode/place?id=…` | —                                                                                                                  |

The query string is part of `path`, already encoded. The app should refuse anything else.

`done`:

- `payload` — the fragment to merge into the route request, computed by `plannerPayload`
  (`lib/plannerSubmit.ts`): `plannerState`, **or** `points`, **or** `file: true`, **or** none of
  them, plus `waypoints` when the route points were touched. `file: true` means the route is,
  untouched, a file the app picked: upload that file, as the site does. `fileId` is the `id` the
  app gave it in `gpx` — not always the last file picked: one the server refused to import, or
  turned down in the replace-or-append question, leaves the earlier one in place. Without an `id`
  the app can only assume the last one. An empty payload on an existing route means « send no
  track ».
- `stats` — `{ distance, ascend, pointCount, line }`: metres, metres of climb, control points, and
  the drawn line as a polyline of precision 6 (latitude then longitude) for the preview card.
- `nameSuggestion` — the name of the last file imported, for a name field still empty.
- `notice: 'tooLarge'` — the state was past its bounds, `points` are sent and the saved track
  loses its control points: show the site's warning (`planner.state.tooLarge`) once saved.

## Trying it without the app

```bash
pnpm build:mobile-planner
pnpm dev:mobile-planner
# or against a backend, as a signed-in member of a team:
API=http://localhost:8080 TOKEN=<access token> TEAM=<team slug> pnpm dev:mobile-planner
```

Then `http://localhost:5199/` (`?theme=dark&locale=en&units=IMPERIAL&routeName=…` are optional),
**with the devtools' device toolbar on**: the page is the touch editor and reads
`(pointer: coarse)`; with a mouse it also draws the site's desktop toolbar over the map.

`dev/mobile-planner/serve.mjs` serves the built files and plays the app: `fake-bridge.js` logs
every message in the console, answers `request` through the server (the API given, or canned
answers: a straight line for a leg, two places for a search, a refusal for an import), opens a
file input for `pickGpx`, reads the browser's position for `locate`, and shows `done`, `close`,
`quotaRefused` and `error` on the page. Nothing of it is in the bundle.

## Tests

`bridge.test.ts` (requests, cancellation, error mapping, multipart) and `done.test.ts` (the
payload) run with the site's Vitest suite. The planner itself is covered by the site's own suites.
