# Mobile end-to-end tests (Patrol)

[Patrol](https://patrol.leancode.co) drives the real app on the iOS simulator or an Android emulator against the **e2e
stack** — the same one as the web suite (`frontend/e2e/`): empty database, mail to mailpit only.
Nothing is mocked: accounts are created through the REST API and verified with the link read from
mailpit.

## Running

```bash
flutter pub global activate patrol_cli          # once; add ~/.pub-cache/bin to PATH
../scripts/e2e.sh up                             # from mobile/: start the e2e stack
bash e2e.sh                                      # every test
bash e2e.sh -t patrol_test/logout_test.dart      # one test (any `patrol test` flag passes through)
```

`e2e.sh` reads the ports from `../.env.e2e`, passes them as dart-defines, and runs on the simulator
named "iPhone 17 Pro Max" (or the UDID in `PATROL_DEVICE`). **Never run a bare `patrol test`**:
the app's `API_BASE_URL` defaults to production, and `E2eConfig` refuses to start a test whose API
is not on `localhost`.

`patrol test` **uninstalls the app from the simulator** after the run, `fr.pedalons.mobile`
included — reinstall your dev build afterwards. `flutter test` does not run these files; they
only run through Patrol.

### On Android

```bash
<sdk>/emulator/emulator -avd <avd> -no-snapshot-save &   # one emulator
E2E_PLATFORM=android bash e2e.sh -t patrol_test/logout_test.dart
```

Give the AVD **4 cores** and turn Digital Wellbeing off. With 2 cores and 2 GB, a whole-suite run
saturates the emulator: a system ANR (« Digital Wellbeing », « System UI ») covers the app,
`ride_participants_map_test` fails on `no share sheet`, the chooser opens late and stays in front,
and the instrumentation never resumes — Back and « Wait » do not unblock it; kill the run. Seen
twice (2026-10-01 and 2026-10-02); the same tests pass alone and on 4 cores.

`<sdk>` is `$ANDROID_HOME`; without it, `e2e.sh` looks for adb where Android Studio installs the SDK:
`~/Library/Android/sdk` on macOS, `~/Android/Sdk` on Linux.

`e2e.sh` wakes the device and keeps its screen on until the end (the phone's own setting is then put back): behind a
lock screen every test fails on its first finder. A phone locked by a code is refused: unlock it first.

`E2E_PLATFORM=android` runs on `emulator-5554` (or the adb serial in `PATROL_DEVICE`) and never
touches a simulator, so it runs beside an iOS run on the same stack — the tests seed under unique
names. Don't `reset`, `down` or `build` the stack while the other one runs. The app keeps
`API_BASE_URL=http://localhost:…`: `e2e.sh` waits for the boot to complete, then `adb reverse`s the
stack's HTTP and mailpit ports. Plain HTTP to `localhost` is allowed by
`android/app/src/debug/res/xml/network_security_config.xml`, debug builds only.

### In CI

`.github/workflows/patrol.yml` runs the suite on an Android emulator **every night** (03:47 UTC) and on
demand (Actions › Patrol › Run workflow), never on pull requests (ledger `MOB-37`). One job builds the stack's
images, then four GitHub-hosted runners each build their own APK, start the stack and an emulator
(Pixel 7, API 36, x86_64, 4 cores) and run a quarter of the files. It uses no secret. iOS still runs
on a workstation only.

The emulator draws a quarter of the Pixel 7's pixels (540 × 1200 at 210 dpi: the same 411 × 914 points
for the app) with system animations off: at full size, software rendering freezes it within minutes
(ledger `MOB-37`). To reproduce it on a local emulator, then put it back:

```bash
adb -s emulator-5554 shell "wm size 540x1200; wm density 210"
adb -s emulator-5554 shell "wm size reset; wm density reset"
```

`tool/patrol_ci.sh` does the splitting, and runs locally too:

```bash
bash tool/patrol_ci.sh list 1/4    # the files of a shard (build and test take the same n/m)
```

- **Left out**: the files of `emulator_exclude.txt`, each with its reason. A test goes there only if
  it can hang the whole shard or if an emulator cannot pass it, never because it is flaky. `e2e.sh`
  ignores that list.
- **On a failure**, the shard uploads `patrol-report-<n>` for 14 days: Gradle's HTML report and JUnit
  files, the failed tests' screens (`screenshot_on_failure` in `pubspec.yaml`, local Android runs
  included), Patrol's output, the logcat and the stack's logs. `host.txt` and `host-post-mortem.txt` hold the
  runner's memory along the way and its kernel log at the end: an emulator that dies only shows as
  `device offline` elsewhere.
- **A shard that runs no test is red**, and Patrol is stopped after 55 minutes: past the job's own
  timeout GitHub would cancel it and publish nothing.
- Nothing is retried: a flaky test shows.

### From an agent (Patrol MCP)

`../.mcp.json` registers a `patrol` server (`tool/patrol_mcp.sh`, the `patrol_mcp` package): an
agent can `run` a test file in a `patrol develop` session, take a `screenshot`, read the
`native-tree`, then `quit`. It uses the same stack, device and dart-defines as `e2e.sh` — both
source `tool/e2e_env.sh` — so the stack must be up first. Set `SHOW_TERMINAL=true` in its `env` to
follow the session's logs in a Terminal window, `E2E_PLATFORM=android` to drive the emulator.

Native wiring: the `RunnerUITests` target in `ios/Runner.xcodeproj`; on Android the
`PatrolJUnitRunner` with the test orchestrator (`android/app/build.gradle.kts`) and
`android/app/src/androidTest/…/MainActivityTest.java`.

## Layout

Follows LeanCode's architecture (the `patrol-test-architecture` skill):

- one test per `*_test.dart` file, each going through `testApp` (`common.dart`), which hands it
  the `modules` and the `apiClients`;
- `openApp($)` mounts the app as a fresh install (keychain and preferences cleared — they outlive
  the app between tests), `openAppSignedIn($, user)` with the user's session already stored;
- `modules/` — one class per feature as the user sees it (`auth`, `navigation`, `profile`); a test
  calls module methods only, never Patrol finders;
- `api/` — `BackendClient` (seeds through the API, each test under a unique name: the database is
  shared with the web suite and never reset) and `MailpitClient`;
- widgets are found **by key only**. Keys live in a `keys.dart` next to their feature
  (`lib/features/auth/keys.dart`, …) and are aggregated in `lib/keys.dart`; add one only for a
  widget a test uses.

Helpers of `common.dart` beyond mounting the app:

- `openLink($, path)` opens an app path as a shared link or a push notification does — through
  `pendingPushRouteProvider`, the same waiting logic as a web link, ancestors rebuilt underneath.
  That is how a test reaches a ride, a post or `/karoo?code=…` without walking the UI to it;
- `eventually(read, until: …)` polls the API for what the backend does on its own schedule (the
  notification dispatcher runs every 15 s);
- `openApp`/`openAppSignedIn` may be called twice in a test (a second user, a relaunch): the
  previous app is unmounted first, its `ProviderScope` and cache with it;
- `testAppKnownDefect(…, defect: …)` is Playwright's `test.fail`: the body describes the fixed
  app, fails today for the documented defect, and the wrapper passes. The day the defect is fixed
  the wrapper fails and asks for `testApp` back — never loosen the assertions instead. It only
  catches what the body throws: a defect the app reports through `FlutterError` (a debug
  assertion, a layout overflow) fails the test whatever the wrapper.

A ride or a trip opened from the home or by `openLink` is pushed above the tab shell: there is no
tab bar to tap until it is gone. `openLink($, Paths.home())` then `Home.waitUntilShown()` brings
the tabs back.

`Module.scrolledTo(key)` needs its widget hit-testable at its centre; a section whose middle is
empty (a short comment's row, a wrap of badges) goes through `scrolledIntoView(key)`, or through a
button inside it.

The platform admin (the stack's `PEDALONS_BOOTSTRAP_ADMIN_EMAIL`) seeds what only it may do: add
members directly. It logs in by OTP, rate-limited to 3 per
5 minutes, so `BackendClient.admin()` keeps its refresh token in the app's temporary directory for
the rest of the run — writing back the rotated one after each refresh: the old one, presented once
its grace is over, revokes the session and costs an OTP.

## Coverage

Transposed from the P0 of [`docs/plans/archive/2026-09-27-e2e-coverage-audit.md`](../../docs/plans/archive/2026-09-27-e2e-coverage-audit.md)
to what the app does — it reads and takes part, it doesn't edit, and it has no server rendering:

| Audit P0 | Test |
|---|---|
| #1, #9 — denied roles, private team | `private_team_test` — a members-only team stays out of discovery; its ride and team links show an error to an outsider. `load_error_delay_test`: that error shows within 10 s — a 4xx is never retried (`providerRetry` on the app's `ProviderScope`) |
| #2 — joining a team | `team_join_test` (join, then leave), `team_invite_only_test` (« Demander à rejoindre » on a closed public team: ask, then withdraw, nobody joins; ledger `API-341`) |
| #2 — creating a team (`flow-team.e2e.ts`; ledger `MOB-165`) | `team_create_test` — a rider with no team opens « Créer une équipe » from the empty « Mes équipes »: no name, the field says why and no team exists; a name and classifieds switched off, the team is created (`ADMIN`, visibility `TEAM`, `enableAds` false — read back from the API), its header offers « Quitter » and « Gérer l'équipe », whose hub shows the seven rows; « Mes équipes » lists it with « Administrateur »; a second creation succeeds too, both teams administered (no cap since ledger `API-230`). Not covered: the address search (it calls the geocoding provider), the time zone sheet (`profile_timezone_test` drives the same sheet). **Green on iOS and Android (16 November 2026)** (ledger `MOB-165`) |
| Team settings (`flow-team.e2e.ts`, web `TeamSettingsPage`; ledger `MOB-166`) | `team_settings_test` — a team administrator opens « Paramètres » from the hub « Gestion de l'équipe » (name and address pre-filled, visibility read-only on a new team), renames the team and switches classifieds off (the API reads the new name, `enableAds` false, and the description, zone and other modules untouched); once the platform allows it, picks « Équipe uniquement » — nothing is written before « Rendre privée » is confirmed —, changes the address from its sheet (the screen comes back on the new slug), is refused a webhook on `http://localhost` (`WEBHOOK_URL_INVALID`, nothing saved), and deletes the team after confirmation (« Mes équipes » no longer has it). A plain member gets no « Gérer l'équipe » and a refusal from the settings link. Not covered: the photo library and the document picker (logo, images, attachments), the time zone change and its preview sheet (the unit tests drive it), a webhook actually saved or tested (it needs a public https endpoint), `MIGRATED_TEAM`. **Green on iOS and Android (16 November 2026)** (ledger `MOB-166`) |
| Members and invitations (`invitations.e2e.ts`, web `TeamMembersPage`; ledger `MOB-167`) | `team_admin_members_test` — a team administrator opens « Membres » from the hub (their own row has no menu), invites an address that is no account's as an organizer (the e-mail is read in mailpit and names the team, the API lists one pending invitation, nobody joined), sees its card and cancels it after confirmation, promotes a member to organizer from the row's sheet (the API reads `ORGANIZER`, the other member untouched), and removes another after confirmation (the API no longer lists them, `memberCount` 2). An organizer reads a refusal from the members link; the administrator's `?invite=1` link opens the invitation sheet, where their own address is refused (`TEAM_INVITE_SELF`, sheet still open, nothing recorded). Not covered: « Renvoyer », a full free team and its contact link, `LAST_ADMIN`, the search and the role filter (the unit tests drive them). **Green on iOS and Android (16 November 2026)** (ledger `MOB-167`) |
| A team's places (web `TeamPlacesPage`, no web e2e; ledger `MOB-168`) | `team_places_test` — an organizer (not an administrator) opens « Lieux » from the hub « Gestion de l'équipe »: the seeded places with their address and their « Départ » / « Arrivée » badges; a form without a name says so and creates nothing; a name alone with « Peut servir d'arrivée » switched off creates the place (the API reads `startPlace` true, `endPlace` false, no address, link or position); renaming another keeps its address and its uses (the update rewrites the whole place); the search keeps the wanted place alone, then ends on « Aucun lieu trouvé »; a place is deleted after confirmation (the API no longer lists it). A plain member reads a refusal from the places link, which opens the screen for the administrator. Not covered: the address search (it calls the geocoding provider), « Voir sur la carte » (it leaves the app), the second page of the list (the unit tests drive it). **Green on iOS and Android (16 November 2026)** (ledger `MOB-168`) |
| A team's default places (`default-places.e2e.ts`; ledger `API-234`) | `team_default_places_test` — an administrator picks the default start in « Paramètres » and accepts moving the team there, creates the default end from the picker, and a ride without a template starts with both (screen and API), one from a template that has none with neither; a default place deleted from « Lieux », the next ride of the same session is saved without it; a start place elsewhere declined with « Garder » leaves the team where it is; a team created without a position offers no meeting place (ledger `API-303`). Not covered: clearing a default place (the web suite has it), deleting a place a ride uses (ledger `API-267`), the meeting place itself (its position comes from the geocoding provider). **Green on Android (19 December 2026)** |
| Moderation — the team's queue (`flow-moderation.e2e.ts` › team moderation, `flow-notifications.e2e.ts` › `CONTENT_REPORTED`; ledger `MOB-168`) | `team_reports_test` — a team administrator opens « Signalements » from the hub: a reported post (type, « 1 signalement », its author, never the reporter) and a reported member (no « Supprimer le contenu », the link to « Membres »); the post's name opens its page and back returns to the queue; « Rejeter le signalement » closes the member's report with no confirmation (the API's open queue no longer has it, the member is still one); « Supprimer le contenu » asks first, then the post is gone for another member and the queue is empty; « Traités » shows both decisions (« Supprimé », « Rejeté »). An organizer opens the queue from the `CONTENT_REPORTED` notification of the inbox, gets no link to the members screen and dismisses the report; a plain member reads a refusal from the queue link. Not covered: a comment's card, a content already gone, the dashboard's « Examiner » (the unit tests drive them), a platform administrator who is not a member. **Green on iOS and Android (16 November 2026)** (ledger `MOB-168`) |
| A team's tag vocabulary (`tags.e2e.ts`, where an admin creates a tag from the tag manager; web `TeamTagsPage`; ledger `MOB-169`) | `team_tags_admin_test` — a team administrator opens « Tags » from the hub « Gestion de l'équipe »: one chip per kind of content with its count (« Sorties (1) », « Parcours (2) »), the routes' tags with their usage (« 1 contenu », « Inutilisé ») and « 2 / 100 tags pour ce type »; a form without a label says so and creates nothing; a label and a colour create a tag of the open kind (the API reads `ROUTE`, `TEAL`, usage 0); the same label in another case is refused (`TAG_LABEL_TAKEN`, the sheet stays open, nothing created); renaming keeps the tag's colour and the route still carries it; deleting a tag in use shows its chip and what loses it, then the API no longer lists it and the route carries no tag — the other kind untouched. An organizer gets no « Tags » row and a refusal from the link, which opens the classifieds' tags for the administrator with `?type=ad`. Not covered: the limit of 100, a kind whose section is off, « Aucune section active », the refresh of the lists and filters after a write (the unit tests drive them). **Green on iOS and Android (16 November 2026)** (ledger `MOB-169`) |
| A team's custom pages (`flow-team.e2e.ts` › team pages, web `TeamPagesAdminPage` / `TeamPageForm`; ledger `MOB-169`) | `team_pages_admin_test` — a team administrator opens « Pages » from the hub: two seeded pages in the team's order, the first with no way up, the last with no way down; « Monter » on the second puts it first (on screen and in the API's order — the site drags); a form without a title says so and creates nothing; a title alone creates a third page (the API reads `TEAM`, last in the order) and « Créer une page » is gone at three; renaming a page keeps its text and its visibility (the update rewrites the whole page); a page is deleted after a confirmation naming it — the row stays, marked « Supprimé », a member gets a 404, and the count is back to two —, then restored (the member reads it again). A plain member reads a refusal from the list's link and from both editor links; the administrator's editor link opens the page pre-filled, « Public » offered even in a private team (ledger `API-228`). Not covered: the rich text editor (a WebView), the photo library and the document picker, the address change, a visibility actually changed, `TOO_MANY_TEAM_PAGES` (the unit tests drive them). **Green on iOS and Android (16 November 2026)** (ledger `MOB-169`) |
| #3 — leader who left the team | `ride_leader_test` — the group still names its leader, never the ride's creator; joining, then « Changer pour » on the other card — one call, no banner (ledger `MOB-134`, lot 8) — after which the card left behind offers to switch back |
| After the ride (`ride-stories.e2e.ts`; ledger `API-347`) | `ride_story_test` — the captain of a group that left writes « Personnes présentes » and the text from the ride page; another member reads it, with no button to write. Not covered: organizer, report, conflict (the unit tests drive them). Never run yet |
| Internal messaging (`flow-messaging.e2e.ts`; ledger `MSG-2`) | `messaging_test` — on a team a platform admin turned messaging on for, a member opens the ride's discussion from its page and writes; what a teammate answers arrives in the open conversation with nothing touched; back home, the icon beside the bell leads to the same conversation; the link of a group's channel they are not in opens on a refusal. Not covered: the outbox off line, corrections, settings, reports, pushes (the unit tests drive them). Never run yet |
| #4 — ad rights | `ad_rights_test` (a non-author may contact, report, block — never delete), `ad_author_test` |
| #5 — notifications | `notification_post_test` (bell badge, entry in the team's name, opens the post, reads it), `notification_mute_test` (a team switched off in the profile's « Notifications »), `notification_settings_test` (the chips of a type are the channels the server declares — none on the e2e stack, no « Résumé quotidien par e-mail » without `EMAIL`; a chip writes its own cell; « Ouvrir mes notifications » and the inbox's settings button lead to one another) |
| #6 — moderation | `report_post_test` (report from the post, three reports hide it), `block_user_test` (block a comment's author, unblock from the profile's « Confidentialité ») |
| #7 — slug change | `slug_change_test` — links under the old team and ride slugs; a member opening the team by its old slug is offered « Quitter » (the page moves onto the current slug, one membership state) |
| #8 — device pairing | `device_link_test` (`/karoo?code=`, then the Hammerhead step — ledger `API-63`), `device_hammerhead_test` (the Karoo's fallback `/karoo/hammerhead`, a refused OAuth back on `/karoo?gps_error=`), `device_manual_code_test` (unknown code, « Réessayer », lowercase), `device_link_signed_out_test` (a link opened signed out survives the login: the device is paired once signed in) |

Beyond the P0 — the P1/P2 of the audit and the app's own screens. A **[known defect]** test would
be a `testAppKnownDefect`, pinning a defect of the app with the evidence in its doc comment; none is
left today.

| Scenario | Test |
|---|---|
| Rides — « Complet » (`rides.e2e.ts` › registration) | `ride_group_full_rollback_test` — a group that fills up while the page is open: the optimistic join is rolled back, the banner names that group and outlives the refetch, the card says « Complet », the other group still takes the rider |
| Rides — the editor (`flow-rides.e2e.ts` › an organizer creates, edits, publishes, deletes; ledger `MOB-80`) | `ride_editor_test` — an organizer creates a draft on a route picked in the sheet, renames it from the ride page's pencil (the API keeps the group's id), publishes it and deletes it from « Gérer la sortie ». `ride_editor_member_test` — a plain member gets no pencil and a refusal from the editor link. Not covered: the photo library, the document picker, the zone from a start place; the template flow is `ride_templates_test` |
| Rides — templates (`flow-rides.e2e.ts` › ride templates, web `RideTemplate*`; ledger `MOB-78`) | `ride_templates_test` — an organizer opens « Gérer les modèles » from the team dashboard, creates a template from the empty list (number 41, group renamed, 12 seats), edits its number from the `⋯` menu (the API keeps the group's id), creates a ride from it (titled « Name #50 », the template's `nextNumber` moves to 51), then deletes it after confirmation. `ride_templates_member_test` — a plain member gets a refusal from the list link and from the new template link. **Green on iOS and Android (16 November 2026)** (ledger `MOB-77`) |
| Routes — the editor (web `CreateRoutePage` / `EditRoutePage`; ledger `MOB-79`) | `route_editor_test` — a team administrator (only an administrator reads a deleted route back, so as to restore it) opens « Créer » from the team's Parcours section, is refused a `notes.txt` (« Fichier refusé », « Choisir un autre fichier »), imports a real GPX (name taken from its track, surface Gravel), renames the route from the pencil, replaces the GPX from « Gérer le parcours » (the API reads 8 km instead of 4), deletes it after confirmation and restores it. `route_editor_member_test` — a plain member gets no « Créer », no pencil, and a refusal from the creation and edition links. The GPX reaches the app through `modules.routeEditor.provideGpx`, which swaps `gpxFilePickerProvider`. Not covered: the native document picker, the photo library (a hand-run recipe, ledger `MOB-77`). **Green on iOS and Android (16 November 2026)** (ledger `MOB-77`) |
| The trash — permanent deletion (`flow-purge.e2e.ts`; ledger `MOB-220`) | `trash_purge_test` — a team administrator deletes a ride (its live menu offers no « Supprimer définitivement ») and the route it uses; erasing the route is refused, the sheet counts and names the deleted ride and opens it; the ride is erased from there, then the route: both answer 404. Not covered: posts, trips, ads and team pages (widget tests) |
| Routes — the planner (web `gpx-planner.e2e.ts`; ledger `MOB-170`) | `route_planner_test` — in a team where the route planner is open, an organizer opens « Tracer sur la carte » from the creation's first step, places three control points and finishes, names the route and saves it: the API lists it, about 3.8 km long, its `planner-state` holds three control points joined by straight pieces, and the team's planner quota counts one save. From the pencil, « Modifier le tracé » opens the saved state; a fourth point lengthens the stored track; a last opening left untouched then renamed keeps the track and its state. The planner is the site's, in a WebView: points go through the page's test-only command (`modules.routeEditor.placeAndFinish`, `PlannerBridge.debugPlace`), placed as straight lines so that **no routing request is sent** — the e2e stack calls Stadia for real when it has a key and fails every routing request without one. Not covered: every gesture on the map (a hand-run recipe), routed legs, the GPX import inside the planner, the quota refusal. **Green on iOS and Android (16 November 2026)** |
| The rich text editor (ledger `MOB-160`) | `rich_editor_test` — a team administrator opens a ride's editor; its « Description » field opens the site's Tiptap editor full screen; text written there reaches the form (rendered in the field once back) and, after « Enregistrer », the ride's `media.markdown` the API reads. The editor is the site's, in a WebView: the text is typed through the app's test-only hook (`modules.richEditor.write`, `RichMarkdownEditorDebug.insertText`, the browser's `insertText` editing command), the page unchanged. Not covered: the toolbar, images and links (`rich_markdown_editor_field_test` drives the bridge), the keyboard opening by itself. **Green on iOS and Android (29 November 2026)** |
| Tables in the rich text editor (ledger `MOB-161`) | Enter from cell to cell on iOS by `rich_editor_test` (skipped on Android: the hook's text typed at the caret does not stay in a cell once Enter moved on). Row and column editing on Android by `rich_editor_table_test` — from a ride's editor, « Insérer un tableau », the cells filled, « Colonne avant » then « Supprimer la colonne », « Colonne après » kept, « Ligne après » then « Supprimer la ligne », and after « Enregistrer » the ride's `media.markdown` holds the table as markdown, never a `<table>`; the cells are typed through the test-only hook `modules.richEditor.typeInCell` (`RichMarkdownEditorDebug.typeInCell`), the toolbar's buttons and the page's table commands are the real ones. Not covered: « - » and space, pasting, « Ligne avant », « Supprimer le tableau » (`tables.test.ts`, `rich_markdown_editor_field_test`). Since 18 December 2026 the same test types `8 h | 8 h 30` in a cell, expects it saved as `8 h \| 8 h 30`, then reopens the ride, adds text to another cell, saves again and expects the same table line for line (no `\\|`, no `<table`); the rendering of such a table is covered by `markdown_content_test` and the bridge by `rich_markdown_editor_field_test`. `rich_editor_table_test` **green on Android (12 December 2026)** before its move onto `keys.richEditor.tableTool(command)` and the round trip; extended version written, not run (no simulator or e2e stack up that night) — to run on Android and iOS |
| Posts — the editor (web post form; ledger `MOB-157`) | `post_editor_test` — a team administrator (only an administrator reads a deleted post back) creates a draft from the dashboard's « Créer » (title only, the API reads `DRAFT`), finds it in « À traiter », renames it from the pencil, publishes, unpublishes after confirmation, deletes it (the API reads `deleted`) and restores it from its banner. `post_editor_member_test` — a plain member gets no pencil, no « Gérer la publication » in the `⋯`, and a refusal from the creation and edition links. Not covered: the rich text body, photos and attachments, tags, a scheduled publication, the slug change. **Green on iOS and Android (29 November 2026)** |
| Ads — the editor (ledger `MOB-159`) | `ad_editor_test` — a plain member publishes an ad from the list's « + » (title, price, place description, no position — its sheet calls the geocoding provider), finds the card marked « Brouillon », publishes it, edits title and price (place and status kept), unpublishes and deletes it: nobody reads it back, the team's administrator included; the `…/annonces/nouvelle` link opens an empty editor. `ad_editor_admin_test` — the administrator renames a member's ad that has an exact point: the author's `…/edit` still holds that point to 1e-9. Not covered: the position picked on the map, photos, a rental, restoring an ad. **Green on iOS and Android (29 November 2026)** |
| Trips — the editor (ledger `MOB-163`) | `trip_editor_test` — an organizer opens `…/voyages/nouveau`, names the trip, picks a route for stage 1, adds stage 2 (the next day) and saves a draft (checked against the API), finds it in « À traiter », publishes it, removes stage 2 after confirmation (the kept stage keeps its id and route), cancels the trip (« Voyage annulé ») and deletes it. `trip_editor_member_test` — a plain member gets a refusal from both editor links, no pencil and no « Gérer le voyage ». Not covered: moving a stage (it does not swap the dates, an open defect of `MOB-163`), date pickers, places, the rich editor. **Green on iOS and Android (29 November 2026)** |
| Ads — a relay that refuses the mail (`ad-contact.e2e.ts`, `page.route`; ledger `MOB-47`) | `ad_contact_delivery_failed_test` — mailpit's chaos mode (`MP_ENABLE_CHAOS`, `MailpitClient.refuseAllMail`) refuses every message at `MAIL FROM`: sending reads « Le message n'est pas parti », keeps the draft and turns the button into « Réessayer », nothing relayed; chaos off (always, in a `finally`), « Réessayer » sends it once. Chaos is stack-wide for a few seconds: never run it beside another suite. **Green on iOS and Android (29 November 2026)** |
| Routes — the generator (`route-generator.e2e.ts`; ledger `MOB-154`) | `route_generator_test` — a plain member has no entry; the administrator opens the generator from the dashboard's « Créer » and from the route list's; the team's location is the start, a bearing is chosen; « Générer » reads the **real** refusal of the e2e engine (no graph: `GENERATOR_UNAVAILABLE`, « Réessayer »). From there the proposals are **simulated** (`fake_responses.dart`, an interceptor on the app's `Dio`, answers built by `route_engine_fakes.dart`): three loops, « Autres propositions » sends the next seed, the second card swiped and used, the planner imports it, « Créer » saves a 50 km route and the team's planner quota counts one. **Green on iOS and Android (29 November 2026)** |
| Routes — the retouch (`route-retouch.e2e.ts`; ledger `MOB-185`) | `route_retouch_test` — the real offer (`ENGINE_UNAVAILABLE`) shows no « Retoucher »; a simulated `NOT_READY` shows the inert row; a simulated offer opens « Ajuster la distance »: bounds, dead zone (« Proposer » off), a real refusal (`GENERATOR_UNAVAILABLE`), a simulated `ROUTE_RETOUCH_NO_SHORTER` (no « Réessayer », the generator offered), then three lengthenings, « Autres propositions », « Remplacer le tracé »: the planner opens on the route, the proposal replaces it, the API reads about 5.5 km under the same name. Not covered: « Déplacer l'arrivée », « Nouveau parcours », the slider and chips, a spent quota. **Green on iOS and Android (29 November 2026)** |
| Audit P2 — « Quitter » from « Ma prochaine sortie » | `next_ride_card_test` — the home card follows a leave from its own button and a join from the ride page |
| Trips — join, leave (`flow-trips.e2e.ts`) | `trip_join_leave_test` — a trip that started yesterday is still open: join (participants name the member), stage card, stages rail, « Aperçu », leave; cancelled behind the app, a pull-to-refresh shows « Voyage annulé » and offers neither « Rejoindre » nor « Se désinscrire » |
| Trips — a stage's thread (`flow-trips.e2e.ts` › a member comments on a stage; ledger `API-11`) | `stage_comments_test` — a comment sent from screen 25 lands in the stage's own thread, never the trip's nor the other stage's; `COMMENT_ON_MY_PUBLICATION` reaches the trip's author with the trip as its subject |
| Dates — the user's timezone (`flow-account.e2e.ts` › timezone picker; ledger `API-15`) | `user_timezone_test` — a member whose preference is `Pacific/Auckland` reads a stage set at 08:00 Paris at its own time, with their Auckland time in the mention — both formatted by `AppFormatters.formatTime`, since the app's language decides the shape (24 h in French, 12 h in English — not the phone's setting, ledger `MOB-134`) |
| Profile — time zone picker (`flow-account.e2e.ts` › timezone picker) | `profile_timezone_test` — « Préférences » › « Fuseau horaire »: « Fuseau de l'appareil » until chosen; « auckland » searched in the sheet, `Pacific/Auckland` picked, shown on the row and kept by `/api/users/me` |
| P1 — comments | `comment_reply_test` — comment from the composer, reply nested under a teammate's comment (no third level), delete one's own, a third party's comment offers report/block but no delete; `COMMENT_REPLY` to the commenter, `COMMENT_ON_MY_PUBLICATION` (never `COMMENT_REPLY`) to the post's author |
| P1 — invitations | `team_invitation_accept_test` — the `TEAM_INVITATION` entry opens « Mes équipes », whose pending card accepts it: the team joins the list, the invitation leaves the API |
| P1 — notifications | `notifications_unread_filter_test` — « Non lues » lists unread entries only; « Tout marquer lu » empties it (its filtered empty state, « Effacer les filtres » as the way out) and the bell |
| P1 — an expired notification (`flow-notifications.e2e.ts`; ledger `NOTIF-17`) | `notification_expired_test` — the announcement of a ride about to start is unread (dot, bell badge); once the ride has started, never opened, it keeps its place in the inbox without a dot and toned down, the bell and « Tout marquer lu » are gone, and « Non lues » is empty. Waits for the real departure, then for the bell's next poll: about three minutes |
| P1 — team pages | `team_pages_visibility_test` — members read TEAM and PUBLIC pages; an outsider of a public team only sees the PUBLIC one (`TeamDetailDto.pages` is filtered by the same rule as reading a page) |
| Account — sign-up (`flow-account.e2e.ts`) | `sign_up_terms_test` — terms unticked: inline error and no mail; ticked: back to the login with the address filled in, the verification mail leaves, no sign-in before it is followed. |
| Account — e-mail verification (`flow-account.e2e.ts`) | `sign_up_verify_test` — the same form, then the link read from mailpit, opened as a mail link: the page signs the rider in, the password works from then on |
| Account — forgotten password | `password_reset_test` — a link opened while signed out is kept; « Mot de passe oublié ? » → mailed link → new password → signed in on that post; old password refused. The link replayed after logout shows « Lien invalide »; « Demander un nouveau lien » with an unknown address shows the same screen and sends no mail |
| Account — deletion | `account_deletion_test` — sole admin of a team with a member: blocked banner names the team, no confirmation. Once alone: the sheet names the team, confirming signs out, the login and another session are refused, the public team answers 404, and the login form refuses the address |
| Ads — location (`ads-browse.e2e.ts` › location map) | `ad_location_map_test` — an ad with a place: « Localisation », its description, the « approximative » caption, a sector over a still map that draws no point (no waypoint, start, end or overlay), centred on the blurred cell within ~1 km of the seeded point and not on it; an ad without a place has no location header, map nor sector |
| Ads — contacting the seller (`ad-contact.e2e.ts`) | `ad_contact_test` — 9, 2001 and ten blank characters keep « Envoyer » off, 10 and 2000 turn it on; sent: the sheet closes, a confirmation replaces the button; one relayed mail, the draft in it, `Reply-To` the buyer, `From` not the buyer, neither address in its body; the ad's API answer carries no seller address. `ad_contact_opted_out_test` — seller not contactable: `AD_CONTACT_OPTED_OUT` closes the sheet, a notice replaces the button, nothing mailed. `ad_contact_rate_limited_test` — ten messages spent through the API: the eleventh shows « Réessayez dans 60 minutes », or a few less (`Retry-After` is what is left of the hour, rounded up), keeps the draft, « Réessayer » enabled, the page keeps its button, the seller got ten mails |
| Rides — past and cancelled (`rides.e2e.ts` › a past ride, `flow-rides.e2e.ts` › cancellation) | `ride_past_cancelled_test` — a ride of yesterday, still `PUBLISHED`, says « Terminée » and none of its two groups offers « Rejoindre », « Quitter » or « Complet »; a ride cancelled behind the app shows its banner, and its single group (its detail is the group's page, ledgers `MOB-69`, `MOB-134`) offers nothing — neither « J'y vais » nor « Quitter le groupe » to a rider the API still counts as registered |
| P1 — a 5xx is not a « not found » (`error-states.e2e.ts`) | `load_error_retry_test` — a 500 on the team, then on the ride (made by `server_errors.dart`, an interceptor the test adds to the app's `Dio`, as the web suite's `page.route`): retried three times (≥ 3 s, four requests), then the page's error — the ride's reads « Erreur de chargement », not « introuvable »; once the server answers again, « Réessayer » loads the page |
| P1 — ride notifications (`flow-notifications.e2e.ts` › personal notifications) | `notification_ride_cancelled_test` — a ride cancelled by its organiser: `RIDE_CANCELLED` reaches the registered rider, never the member who wasn't registered; its entry reads « Une sortie est annulée » and the ride's name, and opens the ride under its « annulée » banner |
| P1 — ride notifications, the joined rider (`flow-notifications.e2e.ts`)| `notification_ride_joined_test` — a rider joins from the app: `RIDE_JOINED`, naming the rider and carrying the group as its excerpt, reaches the ride's creator **and** the group's leader (`RideGroupDto.leader`, not the creator), never the rider; the leader's entry names the rider and the group, and opens the ride, whose card names the leader |
| Routes (`flow-routes.e2e.ts` › platform list, « Utilisé dans ») | `routes_visibility_test` — a signed-in outsider searching the Explorer tab (it opens on the map, the test toggles to the list) finds a public team's public route, never its members-only one nor a private team's; the list/map toggle keeps the search; the route's page draws its elevation profile (from the stored GPX) and « Utilisé dans » lists the public ride alone. A member finds both of the team's routes; a surface filter narrows the list, one nothing matches ends on the filtered dead end; « Utilisé dans » adds the members-only ride and the trip (« via l'étape … ») |
| Team tags (ledger `MOB-39`; `tags.e2e.ts` does it on ads, by URL) | `team_tags_filter_test` — a team with two `ROUTE` tags and a route under each: a member's team route list shows the first tag on the first card, not on the second; the « Tags » chip, that tag ticked and « Appliquer », keeps the first route alone (`?tags=`) |
| Calendar (`calendar.e2e.ts`) | `calendar_test` — the Calendrier tab shows the rides of both of the member's teams, never a public team's public ride; each card names its team, « Inscrit · Groupe A » on the joined one only; a card opens its ride. The team's section shows that team alone; « Copier le lien » puts the team feed URL (`teamFeedUrlTemplate` with the slug) on the clipboard, « Régénérer le lien » replaces the token and the next copy hands out the new URL |
| Trips in the calendar (`flow-trips.e2e.ts`) | `calendar_trip_test` — a trip has its own card beside its stage's, a trip without stages has one too, and it opens the trip (`API-18`) |
| Team — group sizes and capitaines (`ride-group-settings.e2e.ts`; ledger `API-237`) | `team_group_settings_test` — both switched off in « Paramètres »: the ride no longer names its capitaine, the editor offers neither field; a save made meanwhile keeps the stored size and capitaine, back once switched on again |
| Rides — saved elsewhere meanwhile (`ride-group-settings.e2e.ts`; ledger `WEB-262`) | `ride_editor_conflict_test` — the ride renamed through the API while the form is open: the save is refused, the server keeps the other name, « Recharger la sortie » shows it |
| Profile — settings (`flow-account.e2e.ts`) | `profile_preferences_test` — one sub-page after the other from the overview: display name saved (« Mon compte »); « Être contacté » off (« Confidentialité »); imperial units (the example turns to miles); dark theme (the app redraws dark); English (the language row says « English »), then back to French: all reach `/api/users/me`, and with the switch off the relay refuses a buyer `AD_CONTACT_OPTED_OUT` |
| Profile — data export (`flow-account.e2e.ts` › personal data export) | `profile_data_export_test` — « Jamais demandé », « Demander mes données » → « En préparation… »; the scheduler's mail carries a download link; back in « Confidentialité » the card says « Prêt » and the API `READY` |
| Profile — sign out everywhere | `profile_logout_all_test` — « Connexion et sécurité » › « Déconnecter tous les appareils » + confirmation: back to the login, this device's and another device's refresh tokens refused, the password still signs in |
| Session — a refused access token (no web counterpart) | `expired_access_token_test` — the running app's access token swapped for one the server refuses: the profile's participation count still loads with a fresh token, and « Déconnecter tous les appareils » reaches the server (another device's session ends) |
| Moderation — reports beyond posts (`flow-moderation.e2e.ts`) | `report_details_test` — a member reports a ride, a trip, a route and an ad from their `⋯`: each page closes behind its report and the team's moderator finds each in the open queue. `report_members_test` — the same from the « Membres » list (the menu also offers to block) and from a ride's participants sheet, the report naming the member |
| Moderation — a moderator's delete (`flow-moderation.e2e.ts`) | `comment_moderator_delete_test` — an organizer's `⋯` on a member's comment offers « Supprimer » (and « Signaler »); the comment leaves the thread and the API |
| Lists — feeds (`pagination.e2e.ts`, `list-filters.e2e.ts`) | `feed_pagination_test` — 21 posts and a ride in a team of its own: scrolling the team feed reaches the entry the API puts on page 2; « Sorties » keeps the ride alone, « Articles » the posts alone; a search that matches nothing shows the filtered empty state; the home feed reaches its page 2 as well |
| Lists — ads and members (`pagination.e2e.ts`, `list-filters.e2e.ts`, `member-directory.e2e.ts`) | `ads_members_pagination_test` — 22 ads and 22 members: both lists reach their page 2 by scrolling; the « Recherche » chip keeps the wanted ad alone, a search that matches nothing ends on the ads' dead end; the members search narrows the list to one name |
| Lists — comments (`rides.e2e.ts` › comments) | `comments_pagination_test` — a thread of 21 comments: scrolling the post reaches the 21st, on the API's page 2 (the thread loads its next page as its foot nears the screen) |
| Rides — single-group ride (ledger `MOB-69`, web `WEB-79`) | `ride_solo_group_test` — a ride with one group has no group card: « Rejoindre » from the departure block (then « J'y vais »), « Quitter le groupe » at the foot of « Personnes inscrites » (ledger `MOB-134`), checked against the API; the group's own link (`…/groupes/{id}`) opens the ride's detail, not a group page |
| Rides — a group's view on the ride's page (ledgers `MOB-67`, `MOB-68`, `MOB-134`, `MOB-244`) | `ride_group_view_test` — a member taps a group card on « Tous »: the group's view opens in place, on the same page (there is no group page any more), and names the designated leader, never the ride's creator; « Rejoindre » from its departure block registers them in that group (checked against the API); switched to the other group from the group bar, it shows no leader and offers « Changer pour », not « Rejoindre » — the server allows one group per ride —; the group's weather shows in its last section; « Tous » of the bar brings the whole ride back |
| Rides — participants, groups map, exports (no single web counterpart) | `ride_participants_map_test` — « Voir les N personnes inscrites », under the group cards, gathers the riders of both groups (count 2, one row each, not the reader nor the creator); the groups map's pill names the first group, then the one whose card is tapped; « GPS » is on one's own card only (none before joining, ledger `MOB-134`, lot 8), and its GPS sheet's « Fichier GPX » (and « Fichier FIT » when the route has one) follows the route's assets, « Connecter un compteur » without a connected GPS service, and sharing the GPX opens the system share sheet on a GPX file (native tree) |
| Legal pages (`routes-render.e2e.ts` › terms, privacy) | `legal_pages_test` — signed out, from the sign-up form: « Confidentialité » and « Lire les conditions » open their bundled text, and back lands on the form |
| « Signaler un problème » (no web counterpart) | `report_problem_test` — from the profile's « Aide et à propos »: a message under 10 characters once trimmed keeps « Envoyer » off; a suggestion goes out (`POST /api/feedback` 204), the sheet closes and the thanks are shown |
| Push activation banner (no web counterpart) | `push_banner_absent_test` — the e2e server cannot push (`channels` without `PUSH`): the inbox shows no activation banner, and never asks for the permission |

## Not covered yet

Tracked in the ledger: passkeys (`MOB-26`, blocked on the e2e stack's plain-HTTP `localhost`). The
nightly run in CI is written, its first run still to be seen (`MOB-37`). The expired access token (`MOB-38`) is now
`expired_access_token_test`, above. What each
scenario above leaves aside is listed under « Non couvert » in its ledger entry
(`docs/ledger/MOB/<ID>.md`). A test that closes an open entry sets it to `status: done` in the same
commit (see `docs/ledger/README.md`), and adds a row to « Coverage » above.
