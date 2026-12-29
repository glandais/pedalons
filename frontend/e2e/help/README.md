# The help centre's captures

Every picture of `/aide` is taken by a scenario, on the site and in the app, in French and in
English (ledger `WEB-293`). None is made by hand: a screen that changes is captured again, by the
same command.

```bash
scripts/recette.sh build && scripts/recette.sh up   # the e2e stack, on the code to capture
node scripts/help-captures.mjs                      # seed, site, app, build
node scripts/help-captures.mjs site join-ride --lang fr   # one page, one language…
node scripts/help-captures.mjs build                # …then the files the pages show
node scripts/help-captures.mjs check                # which published pictures are out of date
```

A whole run takes about ten minutes. The scenarios write on the stack: same courtesy as a test run when another session uses it. `site`
and `app` share their accounts and their ride, so they run one after the other, never together. « Inviter des membres » sends four invitations a run:
five runs within the hour reach the limit of 20, and its scenario then fails.

**The app on an emulator** has to be asked for, `app --emulator` (the one that is up: the script
starts none); `RECETTE_DEVICE` names the device when there are several, and must agree with the option.
An emulator draws every picture a little differently: never publish some pages from the phone and
others from the emulator. Not tried yet (ledger `WEB-293`). The Android SDK is `ANDROID_HOME`, or else
Android Studio's default place on macOS or Linux.

Drawing a route (`add-route`, on the site) asks the real router: two billed requests per language.

| Step    | What it does                                                                                                                                                                                                                       |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `seed`  | The demo clubs of the store captures, on the e2e stack (`mobile/screenshots/seed.py --target e2e`): two clubs around Annecy, one per language, fictional members only. Kept from one run to the next; `--rebuild` starts them over |
| `site`  | Playwright, `*.help.ts` in this directory, one file per page                                                                                                                                                                       |
| `app`   | Patrol on the Android phone plugged in, `mobile/help_captures/`, one function per page                                                                                                                                             |
| `build` | Crops, draws the rings, encodes to `frontend/src/pages/help/captures/`, then empties `.e2e/help-captures/`                                                                                                                         |
| `check` | Says which pictures are out of date, exits 1 if any; writes no published file. Not part of a whole run — see below                                                                                                                |

## Is a picture out of date?

A screen can change without its scenario failing: the scenario still passes, the picture is now
wrong. After changing a screen the help centre shows (and in `full-test-run`):

```bash
node scripts/help-captures.mjs check                  # every page; or check join-ride --lang fr
node scripts/help-captures.mjs check --git            # git alone: no stack, no seed, no phone
```

- **Git**, always, site and app: a page's scenario (`<page>.help.ts`, `mobile/help_captures/<page>.dart`)
  changed in a commit that its last capture run has not seen, or modified in the working tree. A
  capture run is a commit that carries one of that page's pictures on that surface (`build` kept
  those that looked the same), or that moves the page's own entry of `passes.json` forward. A run of
  another page, or of the other surface, does not count. Shared files (`capture.ts`, `answers.ts`)
  and the Markdown are not counted.
- **`passes.json`**, next to the pictures, is written by `build`: when each page was last captured,
  on the site and in the app. Commit it with the pictures, or **alone when none changed**: that is
  what settles a page captured again for nothing. Only a page captured whole is noted, every picture
  in both languages; `build` says which are not, and what they lack. Never edit it by hand. Two
  branches that both captured conflict there: keep the later instant of each entry.
- **Pixels**, unless `--git`, the site only: the scenarios run again into
  `.e2e/help-captures-check/raw` (`HELP_CAPTURES_RAW`), never into `.e2e/help-captures/`, so a run
  waiting for `build` is left alone. Each picture is prepared exactly as `build` would and compared
  with the published one, with the same rule, by zone and not on the whole picture (one tile of 32 px, the tiles overlapping by half, with more than 6
  differing pixels, `worstTile` in `scripts/lib/help-captures.mjs`, so that a letter's case is
  seen): what `check` flags is what `build` would
  rewrite. A picture flagged leaves `.e2e/help-captures-check/<name>.png`, the published one and
  the new one side by side: **look at it**. A failing scenario, or a picture its page shows that
  the run did not take, is flagged too.
- **The pictures depend on the machine that draws them** (fonts, antialiasing). Run on another
  computer than the last capture run, `check` may flag pictures whose content did not change: look
  at them. `check` itself writes no published picture; it is `site` then `build` that rewrite every
  flagged one. Before committing, restore those that only differ by the drawing
  (`git checkout -- frontend/src/pages/help/captures/<name>.webp`, and their line of `sizes.json`),
  but keep `passes.json`: the page was looked at.
  Not run in CI for that reason.

**When the stack's front end is not your code** (another worktree rebuilt it), capture your own
tree served by Vite in front of the stack's API:

```bash
scripts/recette.sh dev                            # in another shell: Vite on :5174
E2E_BASE_URL=http://localhost:5174 node scripts/help-captures.mjs check join-ride
```

The seed draws the demo routes through the stack's router (`POST /api/router`, Stadia): with no
valid key on the stack it stops with `ROUTING_UNAVAILABLE`, and nothing can be captured.

**The e2e suite's own setup must have run once in this checkout** (`frontend/e2e/.auth/seed.json`,
written by `global-setup.ts`, idempotent): the seed signs in with the password it gives the
bootstrap admin, and `sign-in` finds the team site it shows, the stack's pinned alias, through that
admin. A new worktree has none: `pnpm e2e central-sign-in --project desktop` writes it and checks
the alias's path on the way.

**`sign-in` needs no seed**: its pictures come first and show no club. The account of « Continuer
en tant que » is made by the scenario (`signInCardAccount`, the seed's viewers by name), the team
site's name and address are put right in `answers.ts`. It can run on a stack nobody seeded.

## Adding a capture

1. In both `content/<page>.<language>.md`: `![What the picture shows](<page>-<name>)`, after the
   step it illustrates. The text in brackets is read aloud in place of the picture: never empty.
   A page written before its pictures marks each one where it will go,
   `<!-- capture: <page>-<name> — What the picture shows -->`, kept off the page by `helpContent()`:
   replace that line with the image, same identifier, same text.
   `grep -rn '<!-- capture:' frontend/src/pages/help/content` lists the captures still to take.
2. In `<page>.help.ts`, bring the screen to that state and call `shot('<page>-<name>', { region,
highlight })`: `region` is what is kept, `highlight` the controls the step names.
3. In `mobile/help_captures/<page>.dart`, the same with the app's keys; a new page is also declared
   in `help_captures_test.dart`. A screen the app does not have is left out: the site's picture is
   then shown to everyone.
4. Run `site`, `app` and `build` for that page, **look at the pictures**, commit them with
   `passes.json`.

`helpPages.test.ts` fails on a picture without a file, missing in one language, or no longer shown;
and on a capture still to take whose file already exists, or that differs between the two languages.

## Rules

- **Labels come from the catalogues** (`label('rides.detail.groups.join')`), never written in the
  scenario: both languages run the same one, and a renamed key no longer compiles.
- **A scenario puts back what it needs first** (leaves the groups, cancels the invitations): it
  starts from any state, and runs twice in a row.
- **The rides' dates do not move.** The clubs' rides hang on the first Monday of next June, not on today, so a
  new run shows the same dates until May. `build` keeps the file of a picture that did not visibly
  change: the repository only takes the ones that did.
- **The pictures show production**, not the stack: its name, push rather than e-mail, the three GPS
  services, the generator's proposals, a route's surfaces and its refined elevation (the stack
  puts the HD profile off by a day), the calendar feed's address, a chat
  webhook (never saved on the stack, whose announcements would go out), a ride's forecast
  (`weather.ts`, the ride being a year ahead) and the retouch's proposal (`retouch.ts`, the stack's
  engine having no graph) are put right in `answers.ts`, once for the site and the app. The app
  talks to `help-captures.mjs`, which relays the stack and applies them.
- **An answer that one picture needs and the page's others must not see** (a ride already gone, a team
  closed to free joining) is a scene: `sceneAnswers` in `answers.ts`, asked for in the app by
  `capture.scene('<name>')` and taken back by `capture.scene(null)`. On the site, `page.route`.
- **What the seed does not make, a scenario makes** (`content.ts`): an ad, a draft post with a
  picture and a file (a draft: nobody is notified, no other page's picture moves), a ride template,
  two custom pages, two reported comments on a route. Found by name, made once, left for the next
  run; nothing is resolved or published. The app's scenarios read them: run the site's first.
- **The whole browser, not the headless shell** (`channel: 'chromium'` in
  `playwright.help.config.ts`): the shell draws a native time field in English whatever the
  locale, the browser in the machine's language — a French machine, then.
- **Addresses on screen are `@example.com`**.
- **The phone's owner does not appear.** The status bar is cropped out and heads-up notifications are
  held off during the run, and animations are off (an empty state's icon floats for ever); these
  settings and « stay awake » are given back at the end. `app` refuses
  to run over the store's app, which Patrol would uninstall.
- **The pictures are in Git LFS** (`.gitattributes`). Whoever builds the site needs the files, not
  their pointers: `build.sh` stops otherwise and says what to run, `recette.sh` sends them to the
  remote stack's machine, the nightly e2e workflow pulls these alone.
