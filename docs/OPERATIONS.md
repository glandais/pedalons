# Operations

How Pedalons is deployed, backed up and restored on a host. Workstation setup stays in the
[README](../README.md); this is the server side.

## Deployment

A host is a single-node **Docker Swarm**, and runs **one shared stack** plus **one stack per
environment**, each from its own checkout (`~/shared`, `~/prod`, `~/staging`) with its own `.env` —
and a monitoring stack, from `~/shared` too (see [Monitoring](#monitoring)).
Caddy terminates TLS on the host and reverse-proxies each hostname to that environment's traefik
(`HTTP_PORT`: 8090 for prod, 8089 for staging). Swarm rather than plain compose for what it
reconciles: a `deploy` converges the running services onto the file, and a task that dies is
rescheduled rather than left for a `restart:` policy.

`docker-compose.shared.yml` holds what carries no application data: `versatiles` (the street tiles of the next one, see [The street tiles](#the-street-tiles)) and `osm-route-details` (elevation profile and surface
of routes: the backends read their elevations there, `fast` for a save or the planner, `full` for the
HD catch-up, which also writes the surface; ledger `API-150`, `OPS-58`). `osm-surface`, which only
a release older than phase E called, left it on 2026-11-07 (see
[Phase F: osm-surface and its queue gone](#phase-f-osm-surface-and-its-queue-gone)). **Deploy it, and check that an environment's network reaches it,
before a backend that calls it**: without it nothing fails visibly, but every save keeps the file's
elevations (a planner route gets 0 m and no D+) and every HD catch-up gives up after five attempts,
with no surface.
One instance serves every environment. `tileserver` (tileserver-gl, which drew the thumbnails,
~1.8 GB resident) left it on 2026-12-01: each environment now has its own static-map (ledger
`OPS-72`, `OPS-73`). It owns the `pedalons-shared` overlay network. Route computation is not hosted at all any more: it is
bought from Stadia Maps, with a key per environment, and so is geocoding (see
[Stadia Maps: routing and geocoding](#stadia-maps-routing-and-geocoding)).

`docker-compose.yml` holds everything that must stay isolated per environment: traefik, backend,
frontend, postgres, minio, imgproxy and varnish — and goatcounter, which runs in production only
(see [Web analytics](#web-analytics-goatcounter)). Its `backend` also joins `pedalons-shared` to reach
the shared service by its service name, `osm-route-details`.

The backend's traefik labels (the `&backend-labels` anchor, under `labels` **and** `deploy.labels`) carry a
router, `quarkus-oidc`, for the two OIDC discovery documents, `/.well-known/openid-configuration` and
`/.well-known/oauth-authorization-server` (ledger `API-268`). It matches those two paths exactly, never
`PathPrefix(`/.well-known`)`: `apple-app-site-association` and `assetlinks.json` stay the frontend's. Caddy
forwards `/.well-known/` to the environment's traefik like any other path.

Each environment's `.env` differs from a workstation's in five keys only — see
[The `.env`, on a workstation and on a server](../README.md#the-env-on-a-workstation-and-on-a-server).
The same `docker-compose.yml` also runs on a workstation, under plain compose, to test a build:
[Running the full stack locally](../README.md#running-the-full-stack-locally). It therefore stays
valid for both tools — its header lists what each one ignores.

**Always deploy through `scripts/deploy.sh`**, never `docker stack deploy` by hand:

- `docker stack deploy` reads **no `.env`**. Every `${VAR}` of the file would expand to nothing —
  image tags, memory limits, ports — and a default would silently take its place;
- it picks the **build of the checked-out commit**, `pedalons-backend:${ENV_NAME}-<sha12>` (see
  [Rolling updates](#rolling-updates-and-rollback)), and refuses a checkout with uncommitted changes;
- the stack must be named after `ENV_NAME`: the backup scripts find its containers and volumes
  (`${ENV_NAME}_pg_clusters`) by that name.

```bash
# once per host — the firewall unit (see "Only Caddy may reach traefik") before the swarm
docker swarm init
cd ~/shared && scripts/deploy.sh --shared

# then each environment, on every deploy
cd ~/prod && ./build.sh && scripts/deploy.sh
docker stack ps "$ENV_NAME"        # what is running, and why a task was rejected

# teardown — keeps the volumes
docker stack rm "$ENV_NAME"
```

`./build.sh` needs Maven and Java from SDKMAN, which only `~/.bashrc` loads. An interactive session
finds them. A command passed to `ssh` does not, and neither does `bash -lc` (`~/.profile` does not
source `~/.bashrc`): the build stops at once with `mvn: command not found`. Load SDKMAN first:

```bash
ssh <host> 'source ~/.sdkman/bin/sdkman-init.sh && cd ~/prod && ./build.sh && scripts/deploy.sh'
```

Swarm ignores `depends_on`. The backend therefore waits for its dependencies at boot: Flyway retries
the database for about a minute, and the S3 bucket check retries MinIO for as long. That covers a
stack's first deploy, and every deploy that changes postgres's or minio's spec, since Swarm stops
them (stop-first) while the new backend boots. On a first deploy, `docker stack ps` may still show
varnish `Failed` with `(2)` when it starts before `imgproxy` resolves; its replacement is the one
running, so there is nothing to do.

### Rolling updates and rollback

`./build.sh` tags each image twice: `pedalons-backend:${ENV_NAME}-<sha12>`, never moved once
written, and `pedalons-backend:${ENV_NAME}`, the latest build (what a workstation runs). From a
checkout with uncommitted changes it writes the second only. No registry: on a single-node swarm the
images built on the host are all Swarm needs, and it merely warns that it cannot record a digest.

A deploy of a new commit changes the image in the backend and frontend specs, and Swarm rolls them
**start-first**: the new task boots beside the old one, which keeps serving until the new one's
healthcheck passes (`/q/health/ready`, i.e. after Flyway). traefik's Swarm provider polls the
tasks every 5 s (plus a 2 s throttle): the poll that lists the new task is the one that unlists the
old one, which keeps serving for 15 s after SIGTERM (`quarkus.shutdown.delay`; the drain of the
frontend's `server.js`) before it drains, so no request lands on a stopping task and none finds no
task at all. traefik does **not** health-check these services (`OPS-86`): with one replica a check
can only take the only server out — the old task, marked DOWN at SIGTERM, was dropped seconds
before the next poll brought the new one in, and `/api` answered `503 no available server`. A new task
that never turns healthy is rolled back on its own (`failure_action: rollback`), and
`scripts/deploy.sh` waits for that outcome: it returns once backend and frontend both run the new
build, healthy, and exits non-zero on a rollback or after `DEPLOY_TIMEOUT` seconds (600 by default)
— a deploy that printed no error is one that went through. postgres, minio,
imgproxy and varnish keep the default stop-first: each owns a volume, one instance at a time. So does
goatcounter, spelled out in its file: it migrates its own database at start (`-automigrate`), and two
instances would migrate it at once. `deploy.sh` does not wait for it.

A stop-first service whose image is a floating tag restarts whenever the registry moves that tag,
since `docker stack deploy` resolves it on every deploy. For traefik that is the whole site answering
Caddy's `502` for about 8 s, for postgres the database (ledger `OPS-88`): both images are pinned by
digest, and moving one is a commit of its own, deployed off-peak.

```bash
docker service ps "${ENV_NAME}_backend"           # the rollout, and why a task failed
docker service rollback "${ENV_NAME}_backend"     # back to the previous spec, i.e. the previous build
scripts/deploy.sh --rev HEAD~1                    # or any earlier commit still built
```

**Only as far back as the last migration.** A backend refuses to start on a database holding a migration it does not
know (`FlywayValidateException`, « Detected applied migration not resolved locally »), and Flyway only goes forward: once a
release has applied one, neither command brings back a build from before it. Fix forward instead. The refusal is kept on
purpose (ledger `OPS-94`), and it wins over any rollback described in this file. Check before going back:

```bash
git diff --name-only <target commit> <deployed commit> -- backend/src/main/resources/db/migration   # must be empty
```

A container already running is not affected, so the overlap of a rolling deploy holds and a new release that never turns
healthy still leaves the old one serving; but the old one would not come back if it restarted after the migration.

A rollback below the contract that moved the session cookie to `__Host-refresh_token` (ledger `SEC-61`) signs out
everyone already moved: the previous release reads only `refresh_token`, which the new one deleted as it issued
the `__Host-` cookie. Those people sign in again. Worse, the old `__Host-` cookie and its session stay alive: a
sign-out during the rollback clears only the plain cookie, so once the new release is redeployed the `__Host-` cookie
alone counts and that person is signed in again, possibly to another account than the one used meanwhile. Before
redeploying, revoke the sessions of the site issued by the new release before the rollback, or accept and state that
they come back.

A rollback below API contract `18.11.0` must first move the users who picked the UK unit system
back to imperial: the older backend maps `users.unit_system` with `EnumType.STRING` and fails to load
a `UK` row (ledger `API-103`). The widened `V118` check constraint can stay.

```bash
echo "update users set unit_system = 'IMPERIAL' where unit_system = 'UK';" |
  docker exec -i "$(docker ps -qf name=${ENV_NAME}_postgres)" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

`deploy.sh` keeps the last five builds per image (and whatever a service runs or would roll back
to), and drops the older ones; `--rev` of a dropped commit means `git checkout` + `./build.sh`.

static-map is not built here (ledger `OPS-77`): `deploy.sh` pulls the published version that `docker-compose.yml`
pins before it changes anything, and waits for it in its rollout check. `--rev` only picks the backend and
frontend builds: static-map stays at the version of the checked-out file.

**For about a minute, two backends run against the same database.** What that asks of the code:

- **Flyway migrations stay backward compatible** — the previous release must run on the new
  schema. Renaming or dropping a column takes two deploys: add and write both, then drop.
- **Scheduled jobs may run on both.** Those that claim their work in the database
  (`for update skip locked`: notifications, webhooks, user exports) are safe; any other job must be
  idempotent, since `concurrentExecution = SKIP` only guards within one JVM.
- **`data/cache` is shared** by the two for that while — the cache race described below.

**Requests to join a team (`API-341`, migration `V153`).** A report quoting a request to join is for the team's
administrators only (`content_reports.admin_only`). A release from before `V153` ignores the column and would show
those reports, with the name and message of the person asking, to the team's organizers. Flyway already refuses to
restart such a release on the migrated database (above), so this is possible only while the previous backend is still
serving: the overlap of the rolling deploy, or a new release that never turns healthy after applying `V153`. Should a
rollback below `V153` be forced all the same, delete those rows first:

```bash
echo "delete from content_reports where admin_only;" |
  docker exec -i "$(docker ps -qf name=${ENV_NAME}_postgres)" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

**Texts written after a ride (`API-347`, migration `V155`).** A release from before `V155` does not know
`ride_group_stories`: an account it erases keeps its texts in the database. Nobody reads them (a text of a deleted
account is left out), and the nightly `RideDaySweep` (03:50) of the new release deletes them, so there is nothing to do
for the overlap of the rolling deploy, or after a forced rollback once the new release is back. A removal of a ride group
by the old release deletes its text through the foreign key. The new app (`enableRideStories` is required in a team's
details) needs a backend at contract `23.5.0` or later: deploy the backend before publishing the app.

**Roll call at the start (`API-348`, migration `V157`).** A release from before `V157` neither reads nor writes
`ride_participations.present_at`, and does not erase it at 30 days, a delay the privacy policy states. The overlap of
the rolling deploy needs nothing: the new release's `RideDaySweep` (03:50) erases what is due, accounts erased by the
old one included. Should a forced rollback below `V157` last, run by hand, daily:

```bash
echo "update ride_participations p set present_at = null from ride_groups g
  where p.ride_group_id = g.id and p.present_at is not null
    and (g.start_at < now() - interval '30 days'
      or p.present_at < g.start_at - interval '3 hours'
      or exists (select 1 from users u where u.id = p.user_id and u.deleted));" |
  docker exec -i "$(docker ps -qf name=${ENV_NAME}_postgres)" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

A `.env` value changed on the host takes effect on the next `scripts/deploy.sh`: `env_file` is read
at deploy time and a new value rolls the backend.

### Token form (API-268, API-273)

**Done in production** (steps 1 and 2 of `API-268`, setting on since 2026-12-15 at the latest). `API-273`
removed the setting and the previous form: the backend now issues and accepts the target form only, and
`PEDALONS_AUTH_JWT_OIDC_FORM` is ignored (a `.env` may keep it or drop it). **Rolling `API-273` back** goes to the
release of `API-268` **with the setting on** only (`PEDALONS_AUTH_JWT_OIDC_FORM=true` still in `.env`): with it off,
that release would issue tokens `API-273` refuses (401, Karoo and Garmin unpaired). What follows is kept for that
case and for history.

The access tokens of the site and the app change form (ledger `API-268`): `iss` becomes the domain's URL,
`sub` the member's id, plus `aud`, `typ: at+jwt`, `client_id` and `sid`. The release that brings it accepts
**both** forms and issues one or the other according to a setting, so that the two deployments it takes are
each safe while the previous release still runs beside it for a minute:

| Version | Issues | Accepts the previous form | Accepts the new form |
|---|---|---|---|
| previous release (develop before `API-268`) | previous | yes | **no**: `iss` is refused, 401, and a Karoo or Garmin is unpaired |
| `API-268`, `PEDALONS_AUTH_JWT_OIDC_FORM` absent or `false` | previous (plus a `kid` header it ignores) | yes | yes |
| `API-268`, `PEDALONS_AUTH_JWT_OIDC_FORM=true` | new | yes | yes |

Once an alias exists (`API-269`), going back to the setting off no longer refreshes or opens any session of an alias
(a token without `sid` could not be tied to its alias): the members of the alias sign in again once the setting is back on.

**Before step 1**, read-only, staging then production:

```bash
grep OIDC_FORM .env       # must print nothing, or =false: a .env already switched would put the previous release face to new tokens
echo "select domain, base_url from domains;" |
  docker exec -i "$(docker ps -qf name=${ENV_NAME}_postgres)" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

`base_url` must be the origin the domain is served on (`https://www.pedalons.fr`, `https://staging.pedalons.fr`):
it becomes `iss`, and the discovery documents say it.

1. **Step 1**, setting off: `scripts/deploy.sh`, staging first. Check that signing in on the site and in the app
   works, that a Karoo and a Garmin keep working during and after the update, that `GET /api/oauth/jwks` lists a
   key and that `/.well-known/openid-configuration` answers 200. Then production. Let it run a day in staging
   before step 2.
2. **Step 2**, setting on: `PEDALONS_AUTH_JWT_OIDC_FORM=true` in `.env`, then `scripts/deploy.sh` **of the same
   commit** (a `.env` change rolls the backend). Staging, the recette of `API-268`, then production. From then on a
   third party can verify an access token (RFC 9068); before, it cannot.
3. **Step 3** (ledger `API-273`, done): a release removes the setting and the previous form. Its
   precondition was the setting `true` in production for more than 15 minutes.

**Rolling back**:

| From to | Allowed? |
|---|---|
| step 3 (`API-273`) to step 2 | Yes, with `PEDALONS_AUTH_JWT_OIDC_FORM=true` kept in `.env` |
| **step 3 to step 1** | **No**: the release of `API-268` with the setting off issues the previous form, which `API-273` refuses; there is no going back from step 3 to step 1 in one move |
| step 2 to step 1 | Yes, before step 3 only: `PEDALONS_AUTH_JWT_OIDC_FORM=false`, `scripts/deploy.sh` |
| step 1 to the previous release | **No**: it does not know `V121` and `V122`, and does not start (`OPS-94`) |
| **step 2 to the previous release** | **No, as it is**: it refuses the new tokens (401) and unpairs the Garmin and Karoo units. Switch the setting off and deploy, wait 15 minutes, then go back |
| any release older than `API-268`, during a key rotation | **No**: it does not read `accepted/` |

What the setting does **not** cover and survives a rollback: the `kid` header (always set), the discovery
documents, the JWKS, `userinfo`, the revocation. A sign-out takes effect at once (the session is read at every
request), except for the tile token and an open change stream, which live at most 15 minutes after it.

### OAuth applications (API-201)

**Resource indicator (`API-305`, contract `21.21.0`, migration `V137`).** `PEDALONS_OAUTH_RESOURCES` (comma
separated https URLs of resource servers, an MCP server first) is **empty by default**: the release changes nothing
until it is set. Set it only once every instance runs the version that accepts a two-valued `aud` (a redeploy of the
same code, `OPS-93`); a value that is not an absolute https URL stops the backend at startup, so the previous
version stays in service. `V137` adds two nullable columns, which the previous release ignores.

**Client metadata documents (`API-306`, contract `21.23.0`, migration `V138`).** A `client_id` may be the https URL of
its metadata document. `PEDALONS_OAUTH_CLIENT_METADATA_ENABLED` is **false by default** (discovery then says so, and a URL
`client_id` is an unknown client); turn it on, as `PEDALONS_OAUTH_RESOURCES`, only once every instance runs the version
that understands it (`OPS-93`). `PEDALONS_OAUTH_CLIENT_METADATA_BLOCKED_HOSTS` (default `pedalons.fr`, exact host or `.host`
suffix, comma separated) is how an abusive client is kept from coming back: a redeploy, the list is not in the database.
`V138` widens two varchars (no rewrite) and adds two nullable columns, which the previous release ignores; it answers
`invalid_grant` to such a client, and its nightly sweep revokes their sessions on a rollback.

Contract `20.0.0`, migration `V123` (table `oauth_clients`, an index on `auth_sessions.device_client`). **Precondition**:
step 1 of `API-268` in production (the release contains the code of `API-268`: shipped before, its deployment *would*
be step 1, setting off — it works, but two recettes get mixed).

**A clean cut.** `V123` deletes every row of `oauth_authorization_codes` and every `auth_sessions` row whose
`device_client` starts with `oauth:`. From then on only an application declared in Profile > Devices and services >
My applications obtains a code, and the renewal takes `client_id`. The previous release, running beside for a minute,
never reads the table and takes a deleted session or code for a revoked or unknown one. A new schema, a new index and
row deletions only: nothing the previous release needs is changed.

**Before** (the owner's action): warn the publisher of « Organisons » and the person who uses it, with the date. After
the release they must declare the application, take the generated `client_id` and the exact return address, renew
with `client_id`, and authorize again. **Ask them for their current `redirect_uri` beforehand** and check it against
the rules (`https`, `http://127.0.0.1` / `http://[::1]`, a private scheme with a dot): `http://localhost…` and a
scheme without a dot (`organisons://…`) are refused when declaring.

Read-only count, staging then production, before and after:

```bash
echo "select device_client, count(*) from auth_sessions
       where starts_with(device_client, 'oauth:') and revoked = false and expires_at > now() group by 1;
      select count(*) from oauth_authorization_codes;" |
  docker exec -i "$(docker ps -qf name=${ENV_NAME}_postgres)" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Before: at most « Organisons » (one session in production), no codes. After: no `oauth:` session, until applications
are declared again.

**Order**: staging (`scripts/deploy.sh`; recette in the ledger entry `API-201`), then production, the same commit;
then the app build carrying `MOB-248` (`publish_test.sh`) **after** the backend is in production: it calls
`GET /api/oauth/authorize`, which a previous backend answers 405 (« the request could not be checked »).
During the minute of the update the previous task may still issue a code for an undeclared client: the new backend
refuses its exchange; a session born of it does not renew and the nightly sweep revokes it.

**Listing and deleting an application**: Platform admin > Applications (`/plateforme/applications`), or by SQL, read
only, to look: `select c.client_id, c.name, c.redirect_uris, u.email from oauth_clients c join users u on u.id =
c.user_id;`. Delete through the page or the owner's profile, **never by SQL**: deleting the row alone leaves the
accesses and codes (the nightly sweep ends them, but not before). The owner is not warned when the admin deletes.

**The nightly sweep** (`AuthCleanupScheduler`, before the deletion of expired sessions) revokes any `oauth:` session and
deletes any code whose `client_id` is in no `oauth_clients` row **of the person's domain**; a `client_id` holding `:`
(internal clients) is never swept. Idempotent: two tasks running it during an update do no harm.

**Rolling back**:

| From to | Allowed? |
|---|---|
| lot 2 to the release before it (`API-268` step 1 or 2) | **No**: it does not know `V123`, and does not start (`OPS-94`) |
| back to lot 2 afterwards | Yes, no migration (`V123` already ran). **Revoke first**: during the rollback the previous code accepts any `redirect_uri`, and an application that took a declared client's public `client_id` (shown on every consent screen) holds an `oauth:pdl_…` session that is not an orphan. Replace `<start of the rollback>` and run: `update auth_sessions set revoked = true, revoked_at = now() where revoked = false and starts_with(device_client, 'oauth:') and (created_at >= '<start of the rollback>' or not exists (select 1 from oauth_clients c where c.client_id = substr(device_client, 7)));` — the people concerned authorize again |
| to before `API-268` | Only by the rules of « Token form »: never with the setting on |
| an app with `MOB-248` in front of a backend without lot 2 | The consent screen reads « The request could not be checked »: hence the order above |

### The MCP server

`pedalons-mcp serve` (`mcp/`, ledger `OPS-93`), the service `mcp` of `docker-compose.yml`: a stateless HTTP endpoint
that turns a tool call into one call to this environment's API, with the caller's own token. It holds no data and no
secret, and nothing in it is specific to an environment but three values. It is **off unless `.env` names
`MCP_VHOST`**: `scripts/deploy.sh` then runs one replica of the commit's build and waits for it like the backend, and
leaves the service at 0 replicas everywhere else (the file cannot leave a service out: `docker stack deploy` refuses
profiles).

Three values must agree, and `deploy.sh` refuses a deploy where the first two do not:

| Where | Key | Value (staging) |
|---|---|---|
| `.env` | `MCP_VHOST` | `mcp.staging.pedalons.fr`: the host traefik routes to the service, and the resource `https://<host>/mcp` |
| `.env`, read by the backend | `PEDALONS_OAUTH_RESOURCES` | `https://mcp.staging.pedalons.fr/mcp`, the same resource, to the byte (ledger `API-305`) |
| `.env`, read by the backend | `PEDALONS_OAUTH_CLIENT_METADATA_ENABLED` | `true`: a remote client has no declared application, it names itself by a metadata document (ledger `API-306`) |

Opening it on an environment, in this order:

1. **DNS**: an `A` record of the name to the host.
2. **`.env`**: the three keys above. Production: `mcp.pedalons.fr`.
3. **Deploy**: `./build.sh && scripts/deploy.sh` (`build.sh` builds `pedalons-mcp` with the rest). The backend restarts
   with the two settings; the discovery document then says `client_id_metadata_document_supported: true`.
4. **Caddy**, last, so that the name never reaches traefik before a router takes it (traefik's other rules match
   paths, not hosts: the whole site would answer under the name). A block that imports the access-log snippet
   (`Authorization` is never logged, and the snippet masks `code` and `state`):

```caddyfile
mcp.staging.pedalons.fr {
	header X-Robots-Tag "noindex, nofollow"
	import pedalons_access_log pedalons-mcp-staging-access
	reverse_proxy 127.0.0.1:8089
}
```

   Production: `mcp.pedalons.fr`, `pedalons-mcp-access`, `127.0.0.1:8090`, no `X-Robots-Tag` line (traefik's
   `mcp-headers` sets it anyway). Then `caddy validate`, `chown caddy:caddy` of the new log file,
   `systemctl reload caddy`.
5. **Check**: `curl -s https://<host>/healthz` answers `{"status":"ok"}`;
   `curl -s https://<host>/.well-known/oauth-protected-resource/mcp` names the resource and the environment as its
   authorization server; `curl -si -X POST https://<host>/mcp` answers `401` with
   `WWW-Authenticate: Bearer resource_metadata=…`.

What to know:

- **`MCP_VHOST` also opens the help centre's page** « Brancher un assistant IA » (`/aide/assistants-ia`), with this address
  in it: the backend hands it out as `mcpUrl` in `GET /api/config`. So finish with Caddy without delay: until then the page
  names a server that does not answer (ledger `MCP-5`).
- **The service calls the API by the stack's network** (`PEDALONS_API_URL=http://backend:8080`), not back through
  Caddy: the per-address rate limit of `/api` would see every member as one address. The public host reaches the
  backend in `X-Forwarded-Host`. The discovery document and the keys are read at the public address
  (`PEDALONS_BOOTSTRAP_BASE_URL`), once at start and then on a cache: a server that cannot reach it logs
  `discovery-failed` and retries at the first request.
- **`MCP_CHALLENGE_SCOPE`** (`.env`, `read` by default) is the scope the server tells a client to ask for on its
  first authorization. `read` is least privilege and counts on the client stepping up when a tool answers
  `403 insufficient_scope`. ChatGPT does not (2026-12-20: it reports an expired connection, and its reconnection
  fails with « no browser configuration URL »): with `content`, the consent screen asks for the whole ladder at once
  and no tool is refused later. The person still sees every scope on the consent screen and can refuse.
- **Its own rate limit** is traefik's `ratelimit-mcp` (`RATE_LIMIT_MCP_AVERAGE`, 20 a second, `RATE_LIMIT_MCP_BURST`,
  60), per client address; memory is `MCP_MEMORY` (192M). The container is read-only.
  On a deploy the old task has 100 s to finish its calls (a route save takes up to 90 s).
- **Closing it**: remove `MCP_VHOST` (and the resource from `PEDALONS_OAUTH_RESOURCES`), deploy, and put the Caddy
  block back to `respond 503`. Tokens already issued for the resource keep working on the API until they expire or
  are revoked: the resource in `aud` grants nothing by itself.
- **A previous build** (`scripts/deploy.sh --rev`) needs the `pedalons-mcp` image of that commit: one from before the
  service existed has none, so unset `MCP_VHOST` for it.

### Internal messaging

Off everywhere until a platform admin turns it on for one team (ledger `MSG-2`,
[plan](plans/2026-12-26-messagerie.md)). In this order:

1. **The key first.** Generate one per environment (`openssl rand -base64 32`), write it as
   `MESSAGES_ENCRYPTION_KEY` in that environment's `.env`, deploy. Without it turning a team on answers
   409 `MESSAGING_NOT_CONFIGURED`. Check that the next backup ran: the key travels in
   `secrets.tar.gz.age`, and a database restored without it holds unreadable messages.
2. **Wait for the rolling update to end** before the first team: the previous release would still write
   a plain comment on a ride whose comments have become messages.
3. **Turn a team on**: team > « Paramètres » > « Offre » > « Messagerie », platform admins only. The
   comments of its rides become messages at once; the log says how many
   (`Messaging on for team … comment(s) taken over`). Nobody is notified.

**Turning a team off**, at the same place, gives the comments back, with what was written since in the
rides' discussions. The messages of the groups' channels are not given back, since a whole team would
read them: they stay encrypted and out of reach until messaging comes back on.

**Emergency stop** of a whole domain: « Plateforme » > « Domaines » > « Suspendre la messagerie ».
Nobody reads or writes any message, nothing is erased, and it takes effect at the next request.

Every night the backend erases what is older than 24 months. Texts are never in a log, a push, a
webhook or an e-mail: a push carries the author, the ride and a link.

### Team domains (aliases)

A team's own domain (`DomainAlias`) signs its members in **through the main site** (`/api/auth/central/*`, ledger
`API-269`, design in `backend/SECURITY.md`). Traefik needs nothing: its `/api` rule has no host, so
`https://club.example/api/auth/central/*` reaches the backend and the rest goes to the site. Opening an alias is an
operation of the host, in this order:

1. **Prerequisites.** The club holds the DNS of the name and watches its expiry (a name bought back by someone else
   receives its members' sign-ins: `backend/SECURITY.md`), and hosts nothing there that the platform does not run. Lot 3
   is in production. The token form of lot 1 is the target one (« Token form »: always since `API-273`). `SEC-61` (the session
   cookie under the `__Host-` prefix, contract `21.20.0`) is in production.
2. **DNS**: `A`/`AAAA` (or `CNAME`) of the name to the host.
3. **Caddy**, a block per alias **that imports the access-log snippet** (without it the `callback`'s `code`, `state`, `next`
   and `Location` are written in clear, and `/count` is logged):

```caddyfile
club.example {
	import pedalons_access_log pedalons-access
	reverse_proxy 127.0.0.1:8090
}
```

   On staging: `header X-Robots-Tag "noindex, nofollow"`, `pedalons_access_log pedalons-staging-access` and
   `reverse_proxy 127.0.0.1:8089`. The snippet already masks `code`, `state` and `next` and deletes `Location` and
   `Referer`: nothing to add (`client_id`, `code_challenge` and `iss` are no secrets), and the `log default` of the error
   log covers the block. Then `caddy validate`, `chown caddy:caddy` of the new log files (the known trap),
   `systemctl reload caddy`.
4. **Platform > Domains > the domain > Aliases**: host name, team, name, and a **base address of exactly
   `https://<host name>`** (refused otherwise: `DOMAIN_ALIAS_BASE_URL_INVALID`).
5. **Check**: `curl -sI https://<alias>/connexion` answers `302`, `location: /api/auth/central/start?next=%2F`;
   `curl -sI https://<alias>/api/auth/central/start` answers `302` to
   `https://<main domain>/connexion/site?…` with `set-cookie: __Host-central_signin=…; path=/; …; secure; httponly;
   samesite=lax`; sign in end to end; then `tail /var/log/caddy/<file>-access.log`: the callback's line carries
   `code=REDACTED&state=REDACTED`, and no `Location`.
6. **Cutting an alias** (club gone, name lost, doubtful DNS): Platform > Aliases > deactivate (or delete). Its sessions are
   revoked, their access tokens refused and its pending codes deleted at once; reactivating reopens nothing. A deleted
   name can be created again, under any site: it starts from the new settings and reopens nothing either (`API-326`). Then
   remove the Caddy block. If a hijack is suspected, what the sessions did before the cut remains (invitations, roles, webhooks,
   calendar tokens, notification devices, content): reread those of the alias's teams and warn its members.

**Rolling back** (`scripts/deploy.sh --rev`): from lot 3 to lot 2 is **no longer possible** (`OPS-94`): lot 2 does not
know `V124`, and does not start. What follows held for the data alone. **If an alias exists**, it gets its local sign-in screen and host passkeys back, and its central
sessions become renewable anywhere in the domain: open no alias, and create no passkey on one, while rolled back (such a
passkey would stop working on returning to lot 3). From lot 2 to lot 3 again is allowed. Lot 3 is deployed after lot 2 is
in production and checked; no alias of production exists, so the deployment changes nothing observable on the main site.

### Signed imgproxy URLs

imgproxy reads any object of the bucket, so it only serves URLs signed by the backend (ledger
`AUD-9`): `IMGPROXY_KEY` and `IMGPROXY_SALT`, one `openssl rand -hex 32` each, in the `.env` of
**each environment** (never `~/shared/.env`). Both services read the same two values. A deploy
without them stops before anything starts; a malformed one fails the backend's boot, hence its
rollout. `403` from imgproxy means the two sides hold different values.

**First deploy of a host**, because the old backend still sends unsigned URLs (`/insecure/…`) while
the new one boots, and a refused one fails an upload:

1. add `IMGPROXY_KEY`, `IMGPROXY_SALT` and `IMGPROXY_TRUSTED_SIGNATURES=insecure` to `.env`;
2. `scripts/deploy.sh`, then `docker service update --force "${ENV_NAME}_varnish"`: its VCL is
   bind-mounted and only read at start (the image cache starts empty, the URLs having changed anyway);
3. once the new build is there to stay, remove `IMGPROXY_TRUSTED_SIGNATURES` and deploy again.
   **Until then nothing is protected.**

Put `IMGPROXY_TRUSTED_SIGNATURES=insecure` back before a `--rev` to a commit older than `AUD-9`.

**Changing the key or the salt** needs no transition value, only a quiet moment: imgproxy restarts at
once with the new one, and until the new backend takes over (about a minute) thumbnails missing from
Varnish and image uploads fail. Nothing stored depends on them.

### Rotating the secrets

When: someone who held them leaves, a host or a `.env` may have leaked, or a provider asks for it.
Nothing expires on its own. Per **environment**: staging and production share no secret, and staging
is where to rehearse. Run the nightly backup first (its `secrets.tar.gz.age` holds the old values),
and again at the end: the dumps of the past 30 nights only open their GPS tokens with the
`ENCRYPTION_KEY` of their own night, and their messages with its `MESSAGES_ENCRYPTION_KEY`.

| Secret | Where | Effect of the change | How |
|---|---|---|---|
| `ENCRYPTION_KEY` | `.env` | **Encrypts the members' GPS tokens and each domain's GPS client secrets.** Replaced bluntly, every connection is lost | [Three deploys](#changing-encryption_key) |
| `MESSAGES_ENCRYPTION_KEY` | `.env` | **Encrypts the text of the members' messages** (ledger `MSG-1`). Replaced bluntly, every message is lost. Empty until messaging is turned on | The same three deploys, with `MESSAGES_ENCRYPTION_KEY_PREVIOUS`; the line to wait for starts with `Message key rotation` and ends with `0 message(s) rewritten … 0 unreadable` |
| JWT key pair | `data/keys/{private,public}Key.pem` | A replaced pair refuses every access token in flight at once, and **unpairs the Karoo and Garmin units** (their refresh is not a renewal they can redo). Rotate through `accepted/`, never by replacement | [Below](#changing-the-jwt-keys) |
| `POSTGRES_PASSWORD` | `.env`, and the role inside the database | The variable only counts when the volume is created: the role has to be changed too | [Below](#changing-the-postgres-password) |
| `MINIO_ROOT_PASSWORD` and `MINIO_SECRET_KEY` (same value) | `.env` | MinIO reads it at start; nothing stored depends on it. Uploads and images fail until the new backend is up | Change both, `scripts/deploy.sh`, at a quiet moment |
| `IMGPROXY_KEY`, `IMGPROXY_SALT` | `.env` | About a minute of missing thumbnails | [Signed imgproxy URLs](#signed-imgproxy-urls) |
| `QUARKUS_MAILER_PASSWORD` | `.env`, Scaleway console | None if the old key outlives the deploy | Create the new API key, deploy, send yourself a sign-in code, delete the old key |
| FCM service account | `data/keys/fcm-service-account.json` (600, owned by `PUID`) | None if the old key outlives the deploy | Firebase console, new key for the **same** service account, replace the file, force the backend (below), check a push, delete the old key |
| `STADIAMAPS_API_KEY`, `PEDALONS_FEEDBACK_GITHUB_TOKEN` | `.env`, the provider | None if the old one outlives the deploy | Create, deploy, check a route calculation or a problem report, revoke |
| `ROUTE_GENERATOR_NAMESPACE_KEY` | `.env` | Names the team overlays at the engine: they start again from empty | [The route generator](#the-route-generator) |
| GPS client secrets (Garmin, Hammerhead, Wahoo) | Encrypted in the database | Token refreshes fail between the two changes | New secret at the provider, then platform admin > domain > GPS services |
| age key pair | Private key offline, `BACKUP_AGE_RECIPIENT` in `/root/pedalons-backup.env` | Past snapshots need the **old** private key | [Encryption](#encryption): keep the old one for 30 nights |

A file of `data/keys` is read at start and is not part of the service's spec, so replacing it does
not roll the backend by itself: `docker service update --force "${ENV_NAME}_backend"`.

#### Changing ENCRYPTION_KEY

The backend writes with `ENCRYPTION_KEY` and also reads with `ENCRYPTION_KEY_PREVIOUS` when it is
set. During a rolling deploy two backends share the database, so the new key must be readable
everywhere before anything is written with it:

```bash
openssl rand -base64 32                  # the new key
# 1. .env: ENCRYPTION_KEY=<old>  ENCRYPTION_KEY_PREVIOUS=<new>   then
scripts/deploy.sh
# 2. .env: ENCRYPTION_KEY=<new>  ENCRYPTION_KEY_PREVIOUS=<old>   then
scripts/deploy.sh
# the backend rewrites every stored secret one minute after its start, then every ten minutes:
docker service logs --since 30m "${ENV_NAME}_backend" 2>&1 | grep 'Encryption key rotation'
# 3. once a line says "0 secret(s) rewritten … 0 unreadable": remove ENCRYPTION_KEY_PREVIOUS, then
scripts/deploy.sh
```

Step 1 also prints that line, with nothing to rewrite: only the one of step 2 counts. A value
counted `unreadable` opens with neither key; the log names its table and row. Do not go to step 3
before knowing why — if it was already lost, the member has to connect the service again. The signed
map tile tokens derive from this key too: those in flight are refused during the swap, and the
clients ask for new ones.

**If the old key leaked together with the database**, changing it protects nothing already copied:
have the tokens revoked at the providers as well (new GPS client secrets, members reconnecting).

#### Changing the JWT keys

The backend signs with `privateKey.pem` and verifies with `publicKey.pem` **and** every `*.pem` public key of
`data/keys/accepted/` (ledger `API-268`; `kid` = the RFC 7638 thumbprint of each key). The JWKS
(`GET /api/oauth/jwks`) lists them all and is cached 5 minutes. A rotation goes through `accepted/` in three
deploys, so that no token is ever refused:

```bash
cd data/keys
# 1. publish the next key, without signing with it
mkdir -m 700 next && openssl genrsa -out next/privateKey.pem 2048 \
  && openssl rsa -in next/privateKey.pem -pubout -out next/publicKey.pem && chmod 600 next/privateKey.pem
mkdir -p accepted && cp next/publicKey.pem accepted/next.pem
docker service update --force "${ENV_NAME}_backend"
# wait at least 10 minutes (twice the JWKS cache)
# 2. sign with the next key, still accept the old one
mkdir -m 700 old && mv privateKey.pem publicKey.pem old/ && mv next/privateKey.pem next/publicKey.pem . && rmdir next
cp old/publicKey.pem accepted/old.pem && rm accepted/next.pem
docker service update --force "${ENV_NAME}_backend"
# wait at least 30 minutes (15 minutes of token, plus a margin)
# 3. drop the old key
rm accepted/old.pem && rm -r old
docker service update --force "${ENV_NAME}_backend"
```

During step 2 the old task (signs with the old key, accepts old and next) and the new one (signs with the next,
accepts next and old) accept each other: no 401, no unpaired unit. Check the owner of the files against the old
ones (`PUID`). The backend refuses to start if the signing key is not among the verification keys, so a
mistake rolls back by itself (`failure_action: rollback`).

- **Do not rotate before the `API-268` release runs in production**, and do not go back below it with `accepted/`
  not empty: the previous release does not read it.
- The old replacement (move the pair, `./generate-keys.sh`, deploy) is no longer a rotation: it refuses every
  token in flight and unpairs the Karoo and Garmin units.
- A rotation does **not** close sessions. After a leak of the database, revoke them
  (`delete from auth_sessions`), and everyone signs in again.

#### Changing the postgres password

```bash
docker exec -it "$(docker ps -qf name="${ENV_NAME}_postgres")" \
  sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\\password"'   # typed, not in the history
# then POSTGRES_PASSWORD in .env, at once:
scripts/deploy.sh
```

Open connections survive the change; a new one fails until the deploy. The deploy restarts postgres
(its spec changed): a short outage, so a quiet moment.

### Memory

Every service carries a memory limit under `deploy.resources.limits` — Swarm and compose both
apply it, so a workstation runs under the same ceilings as a host. A container that crosses its
limit is killed by the kernel (`OOMKilled` in `docker inspect`, `task: non-zero exit (137)` in
`docker stack ps`) and Swarm starts a new one.

| Service | Limit | What it covers |
|---|---|---|
| backend | `BACKEND_MEMORY`, 1536M | JVM heap = 60 % of the limit; the rest is metaspace (capped at 256 MB), code cache, threads, Netty buffers, Magika's ONNX runtime |
| varnish | `VARNISH_MEMORY`, 1536M | the image cache, **in memory**: `VARNISH_SIZE`, 1G |
| imgproxy | 1536M | 4 images at once (`IMGPROXY_WORKERS`), each up to 50 Mpx |
| postgres | 1G | `shared_buffers` 128 MB, 30 pooled connections at most per backend task, autovacuum |
| minio | 1G | |
| frontend | 512M | Node sizes its heap from the limit |
| static-map | 1G | ≈ 360 Mo résidents, 2 rendus à la fois, renderer recréé tous les 250 rendus, `MALLOC_ARENA_MAX=2` |
| traefik | 256M | |
| goatcounter | 128M | production only; 36 to 40 MiB at rest, the rest for CSV exports and the dashboard |
| osm-route-details (shared) | 4G | 3G until 2026-12-08 (ledger `OPS-58`). Over the twelve days of one task, anonymous memory plus swap levelled off at 2.0 GiB by day and peaked at 2.75 GiB during the nightly overlay deposits; no leak seen, no OOM. The rest is page cache of the planet's graph, which fills any limit: judge it on `container_memory_rss + container_memory_swap`, never on the working set. Its two tile caches at 256 MB each (512 by default), the generator's budget at 800 MB, `MALLOC_ARENA_MAX=2` |
| versatiles (shared) | 512M | the street tiles of osm-route-details and the contour tiles of the app; about 10 MB resident with the street tiles alone, the rest page cache |
| monitoring stack | 2G in all | see [Monitoring](#monitoring); ~1 GB resident |

**The backend has no `-Xmx`.** The image's entrypoint (`run-java.sh`, from the Jib base image
`ubi9/openjdk-25-runtime`) passes `-XX:MaxRAMPercentage=$JAVA_MAX_MEM_RATIO`, and the ratio is
baked into the image by `quarkus.jib.environment-variables` in `application.properties`. The heap
therefore follows `BACKEND_MEMORY` on its own; raising the limit is the one knob. Without any limit
the same entrypoint would size the heap on the whole host: 80 % of its RAM. Check what a running
backend got:

```bash
docker exec "$(docker ps -qf name=${ENV_NAME}_backend)" sh -c \
  'java -XX:+PrintFlagsFinal -XX:MaxRAMPercentage=${JAVA_MAX_MEM_RATIO} -version | grep MaxHeapSize'
docker stats --no-stream        # usage against each limit
```

**What stays in the heap once warm** (measured on 2026-10-31, ledger `OPS-55`): about 215 MB for
the world time-zone index (timeshape, loaded at the first ride whose time zone it resolves; kept
world-wide on purpose). The decoded elevation tiles the GPX pipeline used to keep per DEM tier left
the heap with ledger `API-150` phase B: it asks osm-route-details instead, and phase E
removed `pedalons.elevation.tile-cache-size` with the code behind it. These figures have not been measured again since. The old gen is two thirds of the
heap: with a 2G limit, about 820 MB.

**A heap OutOfMemoryError leaves a dump** in the environment's `data/cache/java_pid1.hprof`
(`-XX:+HeapDumpOnOutOfMemoryError`, `quarkus.jib.jvm-additional-arguments`), written before
`ExitOnOutOfMemoryError` ends the JVM. It is as large as the heap and holds personal data (e-mail
addresses, tokens, request bodies): analyse it on the host or over an encrypted channel, then delete
it — while it is there, the next OOM writes no new dump. A cgroup kill (exit 137) leaves none.

**Varnish's cache size and its limit go together.** `VARNISH_SIZE` is malloc storage, so it is
resident memory once the cache fills; keep `VARNISH_MEMORY` about half as much again. It used to be
20 G with no limit at all. A smaller cache only costs imgproxy CPU on a miss.

**What a host must hold**: these are ceilings, not usage — but a host should hold the sum of them.
Per environment, 7.3 GB (7.4 GB in production, with goatcounter), plus 2 GB during a rolling update (a second backend and frontend run
beside the old ones, see above); on top, the shared stack's osm-route-details
and versatiles (4.5 GB), and the monitoring stack (2 GB). Two environments with the defaults come to about 25 GB with the host's own share
(Caddy, Docker, the OS): a 32 GB host holds them with room to spare — since 2026-10-17 no routing
tiles compete for its page cache (`OPS-48`). A staging environment can take less through its own `.env` (`BACKEND_MEMORY=1G`,
`VARNISH_SIZE=256M`, `VARNISH_MEMORY=512M`); prod, more `BACKEND_MEMORY` if `docker stats` shows the
backend near its limit.

**Production's backend runs at `BACKEND_MEMORY=3G`** since 2026-12-26, with the image's own ratio (no
`JAVA_MAX_MEM_RATIO` in `.env`): a 1.8 GiB heap whose old gen is 1.2 GiB, and 1.2 GiB for the rest.
Measured from 11 to 26 December 2026: 448 MiB at most still live after a full GC, 292 MiB of
non-heap. 8G dates from the route generator that has since left the backend; the
3.2 GiB it peaked at was mostly garbage, a heap of 4 GiB being in no hurry to collect. At 3G the
limits of the current host add up to about 26 GiB of its 31.25, against 30.8 with 8G. Ledger `OPS-56`.

### Only Caddy may reach traefik

**Swarm cannot publish a port on the loopback.** Given `127.0.0.1:8090:80`, it drops the address
with a mere warning and listens on every interface — which is why `docker-compose.yml` does not
pretend to. And `ufw` cannot close it either: Docker inserts its rules ahead of ufw's. The rule has
to go into the `DOCKER-USER` chain, which Docker consults first and never rewrites — one per
environment port, on the public interface.

**IPv6 bypasses `DOCKER-USER`.** The routing mesh has no IPv6 NAT: Docker serves a published port on
`[::]` through a `docker-proxy` listening on the host itself, so the packets go through `INPUT` and
the proxy relays them over IPv4 from the host. The script therefore also drops each of these ports in
`INPUT`, v4 and v6 (a no-op for IPv4). Without it traefik and Grafana answered from the Internet over
IPv6 (ledger `SEC-29`). Test from **another machine, over IPv6**, not only IPv4: no AAAA record is
not a protection.

`docker swarm init` also opens the swarm's own ports on every interface: 2377/tcp (cluster
management), 7946/tcp+udp (gossip) and 4789/udp — the VXLAN that carries the overlay networks, which
is **unauthenticated**: anyone who reaches it can inject packets into `pedalons-shared` or an
environment's network. A single-node swarm needs none of them from outside. They go through the
host's `INPUT` chain, not `DOCKER-USER`, and a host with no firewall (`-P INPUT ACCEPT`) leaves them
open.

Both sets of rules come from `scripts/pedalons-firewall.sh`, run by a systemd unit **before**
`docker.service`: Docker keeps an existing `DOCKER-USER` chain as it is, so no stack is ever up
without the rules — not even at boot. **Install it before `docker swarm init`**, IPv4 and IPv6
alike. Not `iptables-persistent`: it would save fail2ban's chains and Docker's too, which both
rebuild their own at start.

```bash
install -m 755 scripts/pedalons-firewall.sh /usr/local/sbin/pedalons-firewall.sh
install -m 644 scripts/pedalons-firewall.service /etc/systemd/system/pedalons-firewall.service
# The public interface: `eth0` on some hosts, `ens2`, `enp5s0` on others. A rule naming an interface
# the host does not have is accepted without a word, and drops nothing. TRAEFIK_PORTS (default
# "8089 8090") lists the HTTP_PORT of every environment.
echo "PUBLIC_IF=$(ip -o route get 1.1.1.1 | sed -n 's/.* dev \([^ ]*\).*/\1/p')" > /etc/default/pedalons-firewall
systemctl daemon-reload && systemctl enable --now pedalons-firewall.service
iptables -S DOCKER-USER                                   # one DROP per environment port, 3300 and 8092
iptables -S FORWARD | head -3                             # -A FORWARD -j DOCKER-USER, first
iptables -S INPUT | grep -E '2377|7946|4789'              # four DROP; ip6tables alike
ip6tables -S INPUT | grep -E '8089|8090|3300|8092'        # the IPv6 path, see above
curl -6 -m 4 http://[<host-ipv6>]:8090/                   # from another machine: must time out
```

`--ctorigdstport` matches the port as the client asked for it, before the routing mesh rewrites the
destination; Caddy, which comes in over the loopback, is untouched.

**Then check from another machine, once the first stack is up — it is part of the procedure, not an
option**: `curl -m 5 http://<host>:8090` must time out, while the site answers through Caddy, and
`nc -zv -w 3 <host> 2377` must fail. Nothing
on the host itself can tell: the loopback is not filtered, so a local `curl` succeeds either way.

Postgres, for the same reason, publishes no port at all on a host — a raw Postgres guarded by a
password alone has no business on a public interface. Reach it through `docker exec` (see
[Running SQL](../README.md#running-sql)); a workstation still gets `127.0.0.1:5432` from the overlay.

### Services that stay per-environment

Three services stay per-environment on purpose, even though they look shareable:

- **static-map** (ledger `OPS-72`) — the thumbnail renderer, the published image `ghcr.io/glandais/static-map` (ledger `OPS-77`), carries the basemap style and the trace palette, and its version is pinned in `docker-compose.yml`, so changing the basemap is a deployment, not an operation on a shared service; it sits on the environment's own network only, where its bare name is unambiguous, and `deploy.sh` waits for it like for the backend and the frontend.

- **imgproxy/varnish** — imgproxy only takes a single global `IMGPROXY_S3_ENDPOINT`, so one instance
  cannot serve two MinIO backends. They become shareable if and when MinIO is shared.
- **the vcyclist cache** (`DATA_CACHE_PATH`) — per environment by choice, not by necessity. Two
  backends can share it safely (two of the same environment already do during a start-first
  update): map tiles (vcyclist ≥ 5.1.1) are written to a
  temp file then renamed into place, and only once they decode, so a reader never sees a partial
  file and an unreadable cached tile is fetched again (ledger `OPS-10`). Sharing it across
  environments would save the downloads; it is not done. The directory must stay on one filesystem
  (the rename is atomic only there). Keep it at
  `/mnt/cache`: pointed at `/tmp` it lives inside the container and is re-downloaded in full on every
  restart.

### Rate limiting

Traefik refuses a client past **50 requests per second on `/api` (bursts of 200) and 100 on the site
(bursts of 400)** with a `429` — the `ratelimit` middlewares on both routers of `docker-compose.yml`
(audit M10, ledger `SEC-28`). The thresholds are wide on purpose: a map pans in bursts of tiles, a
first visit loads every chunk, and a club behind one address is still one client. They come from
`RATE_LIMIT_API_AVERAGE`, `…_BURST`, `RATE_LIMIT_FRONTEND_AVERAGE` and `…_BURST` in `.env` when set.
It sits beside the per-address counters of the backend (`AuthThrottle`, ledger `SEC-7`), which
stop a guess at one account; this one stops one client flooding everything.

**The client is the last `X-Forwarded-For` hop** (`ipStrategy.depth=1`), which is right only
because Caddy is the only way in (the section above) and **replaces** the header a client sends
rather than appending to it — Caddy's default while no `trusted_proxies` is configured. Traefik
cannot use the connection's address: that is Caddy's, the same for everyone. So:

- a proxy put in front of Caddy (a CDN, another reverse proxy) makes every client one: set
  `trusted_proxies` in Caddy for it, so the last hop is the visitor again;
- the server-side renders call the backend directly (`API_BASE_URL`), not through Traefik: they
  are bounded by the frontend's limit, not counted twice;
- a stack with nothing in front (the e2e one) sees no header and one client: `.env.e2e` lifts the
  limit.

**Check once deployed**: from outside, a burst of ~300 requests on `/api/config` must end in `429`s,
and a second machine must stay answered meanwhile — if it does not, every client shares one bucket
and the header is not what this section expects.

```bash
seq 300 | xargs -P 50 -I{} curl -s -o /dev/null -w '%{http_code}\n' https://<host>/api/config | sort | uniq -c
```

### Visitors' feedback

`POST /api/feedback` and `POST /api/feedback/errors` are open without a session to the site's visitors
(ledger `ISSUE-5`) and, since contract 18.10.1, to the app's (`ANDROID`, `IOS`, ledger `ISSUE-11`) — under
the **same counters**: an address and a domain have one quota, site and app together. The version an app
sends without a session is shown in the issue, never counted: it does not reopen a closed issue.
Traefik's limits above come first; the backend then applies its own,
`pedalons.feedback.visitor.*` in `application.properties`, each overridable by an environment variable
(`PEDALONS_FEEDBACK_VISITOR_MAX_PER_HOUR`…):

| Property | Default | Counted |
|---|---|---|
| `max-per-hour` | 3 | written reports, per site and address, in memory |
| `max-per-domain-day` | 20 | written reports of all the visitors of a site, 24 h, in the database |
| `errors.max-per-hour` | 10 | automatic errors, per site and address, in memory |
| `errors.max-per-domain-day` | 200 | automatic errors of all the visitors of a site, 24 h, in the database |
| `errors.max-new-issues-per-day` | 3 | crash issues for errors no member saw, within the 10 of the day |

`0` in the two written-report properties, or the two error ones, closes that door. An address is never
written anywhere, log included. It is the second hop from the right of `X-Forwarded-For`: what Caddy
sent, before the peer Traefik appends. To check after a change in front of Traefik: from one network,
the fourth report of the hour answers 429, and one from another network still answers 204. If it
answers 429 too, every visitor shares one counter.

On GitHub, an issue born of a visitor is titled with what the server knows only — `[Bug][web] Sans
session · /connexion`, `[crash][web] TypeError · sans session` — never with the visitor's words or an
error message, which anyone can make up; the text itself is in a code block of the body. The worker
publishes every `pedalons.feedback.github.every` (30 s; the e2e stack sets 2 s and publishes to its own
`fake-github`).

**Ship the backend 18.10.1 before any app build that reports without a session**: an older backend
answers 401: an automatic report is dropped silently, and « Signaler un problème » shows an error.

**Rolling back below contract 18.10.0**: the older worker stops on a row without a member. Delete what
visitors left unpublished first:

```sql
delete from feedback_reports where user_id is null and github_status = 'PENDING';
delete from error_occurrences where user_id is null and signature_id in
  (select id from error_signatures where github_status = 'PENDING');
```

#### When GitHub does not answer

An outage, a rate limit or an expired `PEDALONS_FEEDBACK_GITHUB_TOKEN` loses nothing (ledger `ISSUE-13`):
the rows stay `PENDING` and each waits longer after every failure, from one minute to one hour. The log
says so in `WARN`, with the status GitHub answered and the time of the next try. Once the token is
replaced and deployed, every row is tried again within the hour, crash issues within their daily cap; to
try them at the next pass instead:

```sql
update error_signatures set github_retry_at = null where github_retry_at is not null;
update feedback_reports set github_retry_at = null where github_retry_at is not null;
```

Only content GitHub refuses five times (422) is given up: the row is `FAILED` and the log has one `ERROR`
with GitHub's answer. To count those rows, then give them another chance once the cause is fixed:

```sql
select 'reports', count(*) from feedback_reports where github_status = 'FAILED'
union all
select 'crashes', count(*) from error_signatures where github_status = 'FAILED';

update error_signatures set github_status = 'PENDING', github_attempts = 0, github_failures = 0,
  github_retry_at = null where github_status = 'FAILED';
update feedback_reports set github_status = 'PENDING', github_attempts = 0, github_failures = 0,
  github_retry_at = null where github_status = 'FAILED';
```

### Content Security Policy

The site's CSP is set by the frontend's `server.js` (`frontend/server/csp.js`, ledger `SEC-31`), not
by Traefik: each page carries a fresh nonce for its inline scripts, and the map hosts of its
`/api/config`. Traefik's `site-headers` middleware therefore sets **no** `contentSecurityPolicy` — it
would overwrite the one `server.js` sends. The API keeps **no CSP at all**: it would override the
sandbox policy of downloads (`UploadedContentHeaders`, ledger `SEC-1`) and stop the PDF viewer.

| Response | Header |
|---|---|
| Everything `server.js` answers | `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'` (ledger `SEC-30`) |
| SSR pages, `CSP_MODE` unset or `report-only` (the default) | the above, plus the full policy as `Content-Security-Policy-Report-Only` |
| SSR pages, `CSP_MODE=enforce` | the full policy as `Content-Security-Policy` |

The full policy allows scripts from the site and by nonce only, styles inline (Mantine), images from
any `https:` host (markdown), and `connect-src` to the site plus the hosts `/api/config` names: style
documents and dark variants, the tile hosts of the raster basemaps the backend wraps
(`/api/map/styles/{id}.json`, read by `server.js` and kept ten seconds), the terrain TileJSON, and
Firebase when web push is configured. A third-party style is assumed to keep its sprite, glyphs and
tiles on its own host (true of VersaTiles and IGN); one that does not needs its hosts in
`CSP_CONNECT_SRC_EXTRA` (space-separated origins, in `.env`).

**Violations** are posted by browsers to `POST /csp-report` (a `server.js` route, under the site
router, not the API) and logged as one JSON line each — URLs without query or fragment, at most
20 lines a minute per client and 120 for all senders together, then a `{"dropped":n}` line:

```
{stack="pedalons-prod", service="frontend"} |= "[csp-report]"
```

A violation is logged at its first occurrence. Identical ones in the same minute, whoever sends them,
are only counted, and the minute ends with the same line plus `"repeated":n` (the occurrences **after**
the first) and `"clients":m` (how many distinct clients sent it, the first included; `100` reads « 100
or more »). A client is counted as the backend does (`ClientAddress`: the second hop from the right of
`X-Forwarded-For`, an IPv6 by its /64), held in memory for a minute at most and never logged.

Anyone can post to that route, so a report is not proof on its own: read for a pattern across many
clients (`clients`) and pages. One sender cannot hide the others' reports; it takes six networks or
more to use up the shared 120 lines (ledger `SEC-40`).

**Changing a map provider**: nothing to restart. `server.js` reads the raster styles again every ten
seconds, so pages allow the new tile host at once (under `CSP_MODE=enforce`, one rendered in those ten
seconds needs a reload). It keeps allowing the old host for 24 hours, as browsers hold the previous
style document for a day (`max-age=86400`, `MapStyleResource`). That memory is the process's: if a
deploy replaces the frontend during that day, put the old host in `CSP_CONNECT_SRC_EXTRA` for a day.

**Going to enforce**: run `pnpm e2e:csp` in `frontend/` first (the main pages under the enforced policy,
on a local build; what it does not see is in [e2e/README.md](../frontend/e2e/README.md#the-csp-check-pnpm-e2ecsp)).
Then leave report-only in place on staging and prod long enough to see every page
and basemap used, read the reports (an empty week, or only browser extensions — `blockedURL` of
`chrome-extension`, `moz-extension` — is the signal), then set `CSP_MODE=enforce` in `.env` and
`scripts/deploy.sh`. Rolling back is the same variable set back. **Check once deployed**:

```bash
curl -sI https://<host>/ | grep -i -E '^content-security-policy|^reporting-endpoints'
curl -sI https://<host>/api/version | grep -ic content-security-policy        # 0
curl -sI https://<host>/assets/<any>.js | grep -i content-security-policy     # the SEC-30 four only
```

### Access logs

The host's Caddy writes the **only** access log: Traefik's is off (`--accesslog=false` in
`docker-compose.yml`), since it cannot filter a query parameter and its file, with no volume, died
with the container anyway. The privacy policy (§1, §6) makes two promises about that log, and both
live in the host's Caddy configuration, outside this repository:

- **Nothing sensitive from the query string.** Four kinds of parameters are written away before
  the line is:
  - credentials, because their client fetches them outside the authenticated HTTP stack and
    cannot set a header — `?t=` on `/api/…/tiles/{z}/{x}/{y}.mvt` (the tile token, ~15 min, see
    `TileTokenService`; MapLibre fetches tiles itself, so dozens of lines per map session),
    `?token=` on the ICS calendar feed (it only expires after 90 days *without a fetch*, `SEC-17`: a feed still polled stays valid for ever), and the OAuth
    `?code=`/`?state=` of the GPS-service callbacks; and `?client_secret=`, `?refresh_token=` and
    `?access_token=`, which the clients of `auth.pedalons.fr` put in the URL (ledger `OPS-97`);
  - the device's position: `?lat=`/`?lon=` from the Garmin app (`DeviceRoutesResource`),
    `?nearLat=`/`?nearLon=` from "around me" and the ad proximity probe; and the points a member
    picked in the route generator, `?s=`/`?e=` (start and end, five decimals), which reach the log
    when its page is reloaded or opened from a link (ledger `OPS-79`);
  - what a member types in a search field (ledger `MOB-159`): `?q=` of the address search
    (`/api/geocode/search`) and `?search=` of every list. The stores' privacy declarations say the
    app keeps no search history (`mobile/store-metadata/data-safety.md` §4): that is only true
    while these two are deleted here;
  - the address a member picked for an ad: `?id=` of `/api/geocode/place`, the provider's
    identifier of that place — next to an IP address, it says where the ad's author located it.
- **14 days**, then deleted.

**The filter is written twice, and the two copies must stay identical**: in the snippet for the access
log, and on `log default` in the global options for the **error log**. When traefik does not answer,
Caddy writes a second line, `http.log.error`, to stderr, hence journald, with the IP, the whole URI
and the `Referer`; the snippet's filter never sees it, nor does its `log_skip` (ledger `OPS-79`).
`log default` also covers the sites that keep no access log, such as `auth.pedalons.fr` and its OAuth
`?code=`, `?client_secret=`, `?refresh_token=` and `?access_token=`. journald is not under the
logrotate rule: `MaxRetentionSec=14day` and `MaxFileSec=1day` in `/etc/systemd/journald.conf` keep the same 14 days,
for every service of the host (ledger `OPS-80`). Keep the daily files: journald deletes whole files, as soon as
their first line is too old, so with its default of one month recent lines would go with the old ones.

```caddyfile
# Global options, beside `metrics` (see « Monitoring »).
{
	log default {
		format filter {
			# … exactly the fields of the snippet's `format filter`, below
		}
	}
}

# {args[0]}: the log file's name, so each stack gets its own file under the logrotate glob.
(pedalons_access_log) {
	log {
		output file /var/log/caddy/{args[0]}.log {
			roll_disabled          # logrotate owns the rotation, below
		}
		format filter {
			request>uri query {
				replace t REDACTED
				replace token REDACTED
				replace code REDACTED
				replace state REDACTED
				# strava-auth-proxy's token exchange and API calls (OPS-97).
				replace client_secret REDACTED
				replace refresh_token REDACTED
				replace access_token REDACTED
				# A path to come back to after signing in — it can hold a token (an export link).
				replace next REDACTED
				delete lat
				delete lon
				delete nearLat
				delete nearLon
				# Typed by a member: the address search and the list searches (MOB-159).
				delete q
				delete search
				# The place picked for an ad, /api/geocode/place?id=… (MOB-159).
				delete id
				# The route generator's start and end points (OPS-79).
				delete s
				delete e
				# /count's page and referrer: log_skip does not apply to the error log (OPS-79).
				delete p
				delete r
			}
			# A redirect's Location repeats the raw query string, filter or not.
			resp_headers>Location delete
			# So does the Referer of every asset a page loads: the page's full URL, query and all.
			request>headers>Referer delete
		}
	}
	# The web analytics' pageview requests are not logged at all (see « Web analytics »).
	# log_skip since Caddy 2.8, skip_log before.
	@count path /count
	log_skip @count
}

# The bare domain only redirects, but {uri} carries the query string: it logs through the snippet too.
pedalons.fr {
	import pedalons_access_log pedalons-access
	# 308, not redir's default 302: permanent, and a POST stays a POST.
	redir https://www.pedalons.fr{uri} 308
}

www.pedalons.fr {
	import pedalons_access_log pedalons-access
	reverse_proxy 127.0.0.1:8090
}

staging.pedalons.fr {
	# The staging site renders `index, follow` like production: only this header keeps it out of
	# search engines. Every staging domain needs it.
	header X-Robots-Tag "noindex, nofollow"
	import pedalons_access_log pedalons-staging-access
	reverse_proxy 127.0.0.1:8089
}

# strava-auth-proxy: no access log (OPS-47 for the robots.txt).
auth.pedalons.fr {
	respond /robots.txt "User-agent: *
Disallow: /
"
	reverse_proxy 127.0.0.1:8091
}
```

The host's file also holds sites that are not part of these stacks, and `tiles.pedalons.fr`, the
static Michelin basemap.

Traps already met:

- **`www.pedalons.fr` is the application**, `pedalons.fr` a redirect. Both must import the snippet:
  the redirect sees the same query string.
- **`resp_headers>Location`**: without its `delete`, the redirect's log line carries
  `?lat=…&t=…` in clear in the `Location` header, next to a correctly filtered `uri`.
- **`next` and `Referer`** (ledger `OPS-24`): a data-export link opened without a session is sent
  to `/login?next=/api/export/download?token=…`, so the token rides in `next`, which no `replace`
  named; and the login page's assets then carry that whole URL as their `Referer`. A token must
  never be in a URL path (ledger `API-45`): a query parameter is the only place this filter reaches.
- **`caddy validate` run as root creates the log files as `root:root 0600`**, which Caddy (user
  `caddy`) then cannot open on reload. After any `validate`, `chown caddy:caddy` the **files**, not
  just `/var/log/caddy`.

**`/count` never reaches the log** (`log_skip`, in the snippet): one line per pageview, with the
visitor's IP, user agent, time, host and page, would be each address's browsing history, kept 14
days here and 14 more in Loki — and the privacy policy says the web analytics keep no IP. The trap
grows with the platform: **every club domain and every alias has its own Caddy block, and each must
import the snippet**; a block that does not logs `/count` in clear. Check it on every new domain,
and check `caddy version` once (`log_skip` needs 2.8; `skip_log` before).

Credentials are replaced rather than deleted, so a line still shows that one was there; the
position leaves no trace. Caddy already leaves `Authorization` and `Cookie` headers out of its log.
Rotation, from the repository like the backup logs:

```bash
mkdir -p /var/log/caddy && chown caddy:caddy /var/log/caddy
install -m 644 scripts/caddy-access.logrotate /etc/logrotate.d/caddy-access
logrotate -d /etc/logrotate.d/caddy-access     # dry run: must list every *-access.log
```

Check it bites after `systemctl reload caddy`, on the application **and** on the redirect:

```bash
for h in www.pedalons.fr pedalons.fr staging.pedalons.fr; do
  curl -s -o /dev/null "https://$h/api/version?lat=1&t=x"
done
tail -n 3 /var/log/caddy/pedalons-access.log /var/log/caddy/pedalons-staging-access.log
```

Every line must show `t=REDACTED`, no `lat`, and no `Location` header. A reload that was forgotten
looks like a success: `curl -sI https://pedalons.fr` must show the new configuration, not just the
file. For the error log, as root, after any 502:
`journalctl -u caddy | grep http.log.error | tail -n 3` must show the same masking. And `/count` must leave
none: `curl -s -o /dev/null "https://$h/count?p=/log-check"` for each host, then
`grep -c '/count' /var/log/caddy/*-access.log` stays at 0. Keep
`/etc/caddy/Caddyfile.bak-<date>` until then; rolling back is restoring it and reloading. Installed
on the production host on 29 September 2026 (ledger `OPS-6`). The short TTL of the tile token is
what makes any line written before that inert, and the reason that TTL must never be raised to
hours.

The block of a **team's own domain** (an alias) must import the same snippet: it carries the `callback` of the
central sign-in, whose `code`, `state` and `next` the snippet masks (see « Team domains (aliases) », ledger `API-269`).

### Ride weather (Open-Meteo)

Each backend keeps its own forecast cache from Open-Meteo, in its own database (`weather_cells`,
`weather_hourly`, `weather_daily`, migration V61; `weather_hourly_meteofrance` and `weather_needs`,
V146): a planner (every 5 min) lists the ~5 km cells the
published rides of the next 7 days need, a worker (every minute) refreshes the due ones, and a
nightly job (03:40) purges the old hours and the cells nobody asked for in 2 days. The API **only
reads that cache** — no request ever waits on Open-Meteo, and a provider outage shows the last
forecast flagged as old, never an error. Design and decisions: ledger `API-74`.

A ride, a trip stage or a preview is read from **one model** (ledger `API-344`): Météo-France when
it covers every cell over the whole window, else ECMWF (`weather_hourly`) for all of it; the rain
probability is always ECMWF's. `weather_needs` holds the cells and window of each ride and stage, so
that the card and the page choose alike. Cells cached before V146 read as ECMWF until their next
ordinary refresh.

A location counts as **one call**, or **two** when Météo-France is asked too (a passage within
5 days): a cell with a passage within 24 h costs 48 calls a day, so the default 5 000 hold about 104
of them.

All optional, in `.env` (commented in `.env.example`):

| Key | Default | What it does |
|---|---|---|
| `OPEN_METEO_URL` | `https://api.open-meteo.com` | The free endpoint. A commercial plan is its own host (`https://customer-api.open-meteo.com`) |
| `OPEN_METEO_API_KEY` | empty | Sent only when set. It travels as a query parameter, so nothing logs the request URL |
| `OPEN_METEO_DAILY_CALL_BUDGET` | `5000` | Calls per UTC day, by **this** backend (free plan: 10 000) |
| `OPEN_METEO_HOURLY_CALL_BUDGET` | `4500` | The same per sliding hour (free plan: 5 000) |
| `OPEN_METEO_PER_MINUTE_CALL_BUDGET` | `500` | The same per sliding minute (free plan: 600) |
| `WEATHER_ENABLED` | `true` | `false` stops every call to the provider; what is cached is still shown until it ages out |

The budgets are counted **in memory, per backend**: they reset on restart, and two backends add
up. Open-Meteo counts per egress address, and **prod and staging leave this host by the same
one**: together at their defaults they reach the free plan's 10 000 a day. Give staging smaller
budgets (or `WEATHER_ENABLED=false` when nobody looks at it); the free plan is also for
non-commercial use only — a paid plan is `OPEN_METEO_URL` + `OPEN_METEO_API_KEY` and higher
budgets, no code change.

What it uses is on `/q/metrics` and in the « Open-Meteo » row of the Grafana overview (ledger `OPS-104`), one
series per backend task:

| Metric | What it says |
|---|---|
| `pedalons_open_meteo_calls_total` | calls as Open-Meteo bills them; `sum(increase(…[1d]))` over every `env` is what the host's address spent |
| `pedalons_open_meteo_requests_seconds_*{outcome}` | requests and their duration: `success`, `rate_limited` (429), `failed` |
| `pedalons_open_meteo_budget_used{window}`, `…_budget_limit{window}` | the breaker's counts and budgets, per `day`, `hour`, `minute`; back to 0 with a restart |
| `pedalons_open_meteo_circuit_open` | 1 while the breaker keeps every request back |

What to look for in the backend logs: `Open-Meteo circuit open for 10 min` (three failures in a
row, or a `429`: refreshes wait for the next full hour), `daily Open-Meteo call budget spent`
(paused until 00:00 UTC), `Weather: Open-Meteo request for N cell(s) failed`. In the database,
a healthy cache has recent `fetched_at` and `attempts = 0`:

```bash
docker exec "$(docker ps -qf name=${ENV_NAME}_postgres)" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c \
  "select count(*), max(fetched_at), max(attempts), max(last_error) from weather_cells"'
```

### Automatic route sync to GPS services

A member who connected Hammerhead, Wahoo or Garmin can turn on « envoi automatique » for that
connection (`gps_service_connections.auto_sync`, off by default): the backend then puts the route of
every group they are registered in, leaving within 7 days, on their account at the service, updates
it when the route or its GPX changes, and deletes it 24 h after the group's departure or as soon as
the registration, the route or the switch goes away. Disconnecting the service and erasing the
account delete the automatically sent routes too, best effort. Design and decisions: ledger
`API-120`, plan [`2026-10-16-gps-route-autosync.md`](plans/archive/2026-10-16-gps-route-autosync.md).

Two scheduled jobs do it, never during an HTTP request: a planner (every 60 s) writes the state
each connection should hold into `gps_route_syncs`, and a worker (every 20 s) makes the calls to
the services under a 5-minute lease — at most 30 calls and 10 s per tick, to stay under the
providers' quotas.

| Key | Default | What it does |
|---|---|---|
| `GPS_SYNC_ENABLED` | `false` | `true` starts the planner and the worker, and makes `/api/config` serve `gpsAutoSyncEnabled: true`, which shows the switch in the web and mobile clients |

The window (`pedalons.gps-sync.horizon=P7D`) and the retention after departure
(`pedalons.gps-sync.retention=P1D`) are plain properties, not `.env` keys. **Prod and staging run
with `GPS_SYNC_ENABLED=true`** since 16 October 2026; the privacy policy describes the feature
(ledger `LEGAL-21`).

**Turning it off freezes, it does not clean up.** With `false`, the planner and the worker stop:
routes already sent stay at the services, and are no longer updated or removed, even after the
ride — the policy promises that removal. The switch disappears from the clients, the stored
`auto_sync` values are kept, and turning the flag back on resumes from them (the planner catches up
on its first pass). Manual sends (« Envoyer vers l'appareil ») work either way: they go through the
same table but never depend on the flag.

What to look for in the backend logs: `Route sync N: <service> <op> failed (…)` (one call failed;
the row is retried with a backoff), `token refresh refused` (the connection now needs a
reconnection), `Route sync planning failed` / `Route sync failed` (a whole tick failed). A `401`
or a Garmin `412` marks the connection « à reconnecter » (`sync_reconnect_required_at`), a `429`
pauses it until `Retry-After` (`sync_paused_until`). When Garmin refuses both the token and its
refresh, the connection is deleted instead (`Connection N deleted: authorization withdrawn`). In the database, a healthy sync has rows
with `attempts = 0` and no `last_error`:

```bash
docker exec "$(docker ps -qf name=${ENV_NAME}_postgres)" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c \
  "select (ride_id is not null) as automatic, count(*), count(external_route_id) as at_service,
          max(attempts), max(last_error), max(synced_at) from gps_route_syncs group by 1"'
```

**Garmin's notices** (ledger `API-252`): in Garmin's API tools
(`https://apis.garmin.com/tools/endpoints`, where a new host first goes through a review of a day or two), the deregistration and the
user permission change notifications of the domain's app both point to
`https://<domain>/api/gps/webhooks/garmin`, as *push*, on the host members use (the domain is read
from it, and a redirect would lose the notice). No secret to configure: Garmin signs nothing, so the
backend never trusts a notice and asks Garmin, with the member's token, what is still allowed. Logs:
`Garmin notice: …`.

### Web analytics (GoatCounter)

The site's audience is measured by a self-hosted [GoatCounter](https://www.goatcounter.com), the
`goatcounter` service of `docker-compose.yml`, with its own database `goatcounter` on the
environment's postgres. Design, what is counted and why: `docs/plans/archive/2026-10-15-web-analytics.md`
(ledger `OPS-36`). What this section keeps true is the privacy policy's promise: **pageviews only,
no cookie, no session, no IP kept**.

- **Production only.** Its `.env` sets `GOATCOUNTER_VHOST`, `GOATCOUNTER_DB_PASSWORD` and
  `GOATCOUNTER_ADMIN_EMAIL` (`.env.example`); staging sets none, and `deploy.sh` then runs
  goatcounter at 0 replicas — a service with no task gives Traefik no router, so `/count` there falls
  to the site's 404 page. `deploy.sh` refuses one of the first two keys without the other, and
  `PEDALONS_ANALYTICS_COUNT_PATH` (the site's own switch, served in `/api/config`) without them. On a
  workstation and in the e2e stack it sits behind a profile, `analytics`, that nothing enables.
- **One GoatCounter site for every host.** Traefik routes `Path(/count)` on every host that reaches
  it, so a club domain needs nothing here (but see [Access logs](#access-logs)), and its
  `count-headers` middleware rewrites `Host` to `GOATCOUNTER_VHOST` and strips `Cookie`, `Referer`
  and the client-settable IP headers (`X-Real-Ip`, `Cf-Connecting-Ip`, `Fly-Client-Ip`,
  `X-Azure-Socketip`), so the IP GoatCounter reads is the one Caddy wrote. The club's host travels in
  the counted path.
- **Not in the backup.** The statistics are disposable: `backup.sh` dumps `POSTGRES_DB` only, and
  `restore.sh` recreates an empty `goatcounter` database (below).
- **Not waited for by `deploy.sh`**, and off the site's path: a GoatCounter that does not start fails
  no deploy.

#### First deployment

The service is deployed before its database role exists, so it **restarts in a loop** until the
first command below — expected, and harmless (`pq: password authentication failed`; the DSN carries
no password, which goes through `PGPASSWORD`).

```bash
# .env: GOATCOUNTER_VHOST=stats.pedalons.internal, GOATCOUNTER_DB_PASSWORD=$(openssl rand -hex 24),
#       GOATCOUNTER_ADMIN_EMAIL=<the controller's address>
scripts/deploy.sh
scripts/goatcounter-init.sh db       # role + database, GoatCounter restarted and migrated
scripts/goatcounter-init.sh site     # from a terminal: site + account (password prompted), settings
```

Both are idempotent, and do nothing where `GOATCOUNTER_VHOST` is empty. No secret goes on a command
line: the SQL reaches `psql` on its standard input, the account's password through GoatCounter's
prompt. `db` sets the role's password from `.env` on every run — after changing it in `.env`, run
`deploy.sh` then `db`.

#### Settings

A new GoatCounter site starts with **sessions on** — and with sessions on, GoatCounter writes
`<user agent>-<IP>-<site>` in clear into its `store` table on every shutdown. `goatcounter-init.sh
site` therefore stops GoatCounter **before** creating the site (from a one-off container of the same
image, in the postgres container's network namespace), sets them by SQL, deletes any session a
shutdown wrote, and only then starts it again: no hit is ever counted with the defaults, even with
live traffic on `/count` (after a restore, the site's switch still set). GoatCounter caches its
settings, hence the stop. The script fails unless they read back:

| Setting (*Settings* page, 2.7) | Value | Column |
|---|---|---|
| *Data collection* | **Referrer**, **User-Agent**, **Size**, **Country** checked; **Sessions**, **Region**, **Language**, **Individual pageviews** unchecked | `settings.collect = 30` |
| *Data retention in days* | **730** (24 months, aggregated tables included) | `settings.data_retention = 730` |
| *Dashboard viewable by* | Only logged in users (the default) | `settings.public = private` |
| *Allow adding visitor counts on your website* | unchecked (the default) | `settings.allow_counter` |
| API tokens | none | |

**Never tick a box back on in *Settings***: *Sessions* brings back the clear `<user agent>-<IP>` keys,
*Individual pageviews* a row per pageview. Re-running `goatcounter-init.sh site` puts the values
above back. To check them, and that nothing per visitor is kept:

```bash
pg() { docker exec -i "$(docker ps -qf name=${ENV_NAME}_postgres)" sh -c 'psql -U "$POSTGRES_USER" -d goatcounter -tA'; }
echo "select settings->>'collect', settings->>'data_retention', settings->>'public' from sites" | pg   # 30|730|private
echo "select count(*) from hits" | pg                                          # 0
echo "select value from store where key = 'session'" | pg                      # empty maps only
echo "select min(day) from hit_stats" | pg                                     # never older than 730 days
```

**The retention purge** runs once a day, **24 h after GoatCounter starts**, and its timer restarts
with it: a GoatCounter restarted every day never purges. Look at `min(day)` now and then.

**Once a year, review the retention** (the CNIL recommends reviewing it periodically): is 730 days
still what the five questions of the plan need? If it changes, change `DATA_RETENTION` in
`scripts/goatcounter-init.sh`, re-run `site`, and rewrite the privacy policy's « 24 mois » / « 24
months » (sections 1 and 6, FR and EN) in the same commit.

#### The dashboard

Production only, for the controller alone: no Caddy block serves `GOATCOUNTER_VHOST`, no port is
published, and the `goatcounter-dash` router answers on that host only, on the environment's
Traefik — so the way in is a tunnel to `HTTP_PORT`, as for [Grafana](#grafana):

```bash
ssh -L 8090:127.0.0.1:8090 <host>        # prod's HTTP_PORT; staging (8089) runs no GoatCounter
# /etc/hosts on the workstation: 127.0.0.1 stats.pedalons.internal
# then http://stats.pedalons.internal:8090 (GoatCounter drops the port before looking up the site)
```

Its login cookie has no `Secure` flag over this `http://` tunnel; nothing else reaches it. Check
once, from another machine, that a request through Caddy with `Host: <GOATCOUNTER_VHOST>` does not
get the dashboard.

**Never use « Forgot password ».** GoatCounter has no mail relay here: it writes its e-mails to its
standard output, so the reset link would land in Loki. Change the password with:

```bash
scripts/goatcounter-init.sh password    # prompted; handed over through docker exec's environment
```

(`goatcounter db update user -password <value>` takes the value as given, on the command line,
where `ps` shows it.)

#### Logs

GoatCounter writes no access log (`/count` is excluded even with `-debug=req`). But **when it fails to
store a hit** — postgres down, a panic — its error log dumps the hit, **raw IP and user agent
included**, as a `hit = &{…}` line (`paths = …` for the pending ones). Alloy drops those lines
before Loki (`services/monitoring/alloy/config.alloy`), and the service's Docker log is rotated
short (2 × 1 MB) to bound the copy left on the host. After every GoatCounter upgrade, check that the
filter still bites: stop postgres for a few seconds while a hit arrives, then search Loki
(`{service="goatcounter"} |= "hit ="`) — nothing must come back.

#### Restore

`restore.sh` holds goatcounter at 0 with backend and frontend (`deploy.sh --hold-app`), then, after
`pg_restore`, runs `goatcounter-init.sh db`: role and empty database recreated, GoatCounter back on
them. **The site and its account went with the old database**: the script ends by saying so, and
`scripts/goatcounter-init.sh site` (from a terminal) recreates them — with GoatCounter stopped until
its settings are in place, so the live hits of the meantime are lost, never counted with a new
site's defaults. Until then `/count` refuses every hit — the site is unaffected.

### Stadia Maps: routing and geocoding

Route computation (`/api/router`, behind the web planner) is done by **Stadia Maps**
(`POST https://api-eu.stadiamaps.com/route/v1`, a Valhalla-compatible API on Stadia Maps' EU-only
host: the requests stay on servers in the European Union), not by a service of ours:
the self-hosted `valhalla` of the shared stack and its 17 GB of OSM tiles left on 2026-10-17
(ledger `OPS-48`). The backend sends the planner's waypoints, the profile and its costing options,
nothing else — no account, no client IP — and the privacy policy says so (§4 and §5, ledger
`LEGAL-23`).

The same key and the same host serve **geocoding** since 2026-10-17 (ledger `OPS-49`), in two
ways that must not be confused:

- **The forms' place search** (team location, meeting places, ads) still goes through the backend,
  authenticated by the same `Authorization: Stadia-Auth …` header, in two steps (ledger `API-129`):
  `GET /api/geocode/search?q=` (signed in, 3 characters minimum, 5 results, 24 h Caffeine cache
  `geocode-search`) calls `GET https://api-eu.stadiamaps.com/geocoding/v2/autocomplete` with the
  typed text and the display language — suggestions, usually without a position; once the user
  picks one, `GET /api/geocode/place?id=` (24 h cache `geocode-place`) calls
  `/geocoding/v2/place_details?ids=` for that one. Credits (stadiamaps.com/pricing, 2026-10-17): v2
  autocomplete 1 per request, Place Lookup 20 per id — about 24 credits for a typed search and a
  pick, against about 80 with the v1 autocomplete (20 per request) used until then. Each user has a
  budget of 2,000 credits per UTC day for the two calls together
  (`pedalons.limits.geocode-daily-credits-per-user`, table `geocode_daily_credits`, ledger `API-313`),
  cached answers included; once it is spent the place lookup is a 429
  (`GEOCODING_DAILY_LIMIT_REACHED`) and the search answers an empty list. A failed place
  lookup is a 503 the form shows (search and pick again, or leave the position empty). Nominatim is
  gone with it: no `NOMINATIM_URL`, no `GEOCODE_USER_AGENT`, no usage-policy `User-Agent` to
  maintain (the Open-Meteo client now has a `User-Agent` of its own, `pedalons.weather.user-agent`, which a fork
  overrides with `PEDALONS_USER_AGENT`; see `.env.example`).
- **The search bar of the free-roaming maps** (web planner, routes map, GPX tool; ledger `WEB-99`)
  calls `api-eu.stadiamaps.com` **from the browser**, with no key at all: Stadia Maps authenticates
  it by the page's origin (`Origin`/`Referer`), against the domains declared in their dashboard.
  **`pedalons.fr` and all its subdomains are declared**; `localhost` passes without a key, under a
  strict quota. A deployment on another hostname needs that hostname added in the Stadia Maps
  dashboard (*domain-based authentication*), or its search bar answers nothing — the rest of the
  map is unaffected, and the forms' search, which goes through the backend, keeps working. The
  frontend's CSP (`frontend/server/csp.js`) always allows `https://api-eu.stadiamaps.com` in
  `connect-src`, so nothing is to be configured there.

| Key | Where | What it does |
|---|---|---|
| `STADIAMAPS_API_KEY` | the `.env` of **each environment** (`~/prod/.env`, `~/staging/.env`), never `~/shared/.env`: the shared stack has no routing any more | One key for routing and the forms' geocoding. Sent as `Authorization: Stadia-Auth …` on every request. **Required** in `%prod`: `docker-compose.yml` restates it with `:?`, so a deploy without it stops before any container starts (the backend itself would start and fail every route with a 500: the header is resolved per request). `scripts/dev-env.sh` exports it for `mvn quarkus:dev`; the e2e stack takes it from the shell or the workstation's `.env` (`scripts/e2e.sh`), the CI from a GitHub secret of the same name |
| `STADIAMAPS_URL` | optional | `https://api-eu.stadiamaps.com` by default (EU-only host; `https://api.stadiamaps.com` is the global one, same key), used by both the routing and the geocoding REST clients; another Valhalla-compatible host for a test — but then the geocoder points at it too |

One key for prod and staging works (Stadia Maps counts requests per key); a second key makes
staging's usage readable apart on their dashboard, and revocable alone. **The key never reaches a
log**: the request URL is not logged, and a failure is logged by its status only —
`Stadia Maps routing failed with status 429` means the plan's quota is spent (the planner answers
an error until the quota renews or the plan is raised), `401` a wrong or revoked key, `5xx` their
outage. The geocoder shares the quota and the key: on any failure it answers an empty list, not an
error, so a dead key shows up as forms that find no address — check the backend log for the
geocoding client's warning before suspecting the data. Published limits, which a planner can hit: 50 locations per request, and at most 500 km as
the crow flies between the farthest two for `bicycle` (250 km for `pedestrian`, 5 000 km for
`motorcycle`) — a longer route is refused by Stadia Maps, not split by us. Try a host's key
without printing it:

```bash
# A 401 on any path only says the key is missing or wrong; the path itself is /route/v1 (/route/v2 answers 404).
(set -a; . ./.env; set +a; curl -s https://api-eu.stadiamaps.com/route/v1 \
  -H "Authorization: Stadia-Auth $STADIAMAPS_API_KEY" -H 'Content-Type: application/json' \
  -d '{"locations":[{"lat":48.11,"lon":-1.68},{"lat":48.2,"lon":-1.6}],"costing":"bicycle"}' | head -c 300)
```

**Switching a host from Valhalla** (the repository switched on 2026-10-17; on a host, in this
order, because step 2's old backend still talks to `valhalla` until it is replaced):

1. add `STADIAMAPS_API_KEY` to `~/prod/.env` and `~/staging/.env`;
2. `scripts/deploy.sh` in each environment — the new backend needs no `valhalla`;
3. `scripts/deploy.sh --shared` from `~/shared` — the `valhalla` service leaves the stack;
   `tileserver` stays, and so do the `pedalons-shared` network and the backend's membership in it;
4. by hand, once `docker service ls` no longer lists `pedalons-shared_valhalla`: remove
   `~/shared/data/valhalla` (17 GB; its files are root's, so from a root context:
   `docker run --rm -v ~/shared/data:/d alpine rm -rf /d/valhalla`), drop `VALHALLA_TILE_URLS`
   from `~/shared/.env`, and delete the cold copy `OPS-9` had sent to the backup host
   (`pedalons-shared/` there).

### The street tiles

osm-route-details matches tracks on VersaTiles street tiles (surface, bridges, tunnels). On the server they
come from the `versatiles` service of the shared stack, which serves a local copy of the planet,
`~/shared/data/versatiles/<VERSATILES_FILE>` (67 GB, not backed up: it is downloaded again). The
static-map of each environment reads the same file, without going through `versatiles`: its `.env`
names it again (`VERSATILES_DIR`, an absolute path, and `VERSATILES_FILE`). A workstation
and the e2e stack keep the public server, `tiles.versatiles.org`. Keep the **whole planet**: outside the
extent of an extract the answer is 204, read as "no street here", and routes abroad would lose their
surface without any error.

A release comes out every two to four months ([list](https://download.versatiles.org/)); nothing forces an
update, the surface only ages. To install one, under its own dated name:

```bash
cd ~/shared/data/versatiles
F=osm-vector.20261027.versatiles; U=https://download.versatiles.org/osm-vector/$F
curl -fLO "$U.sha256"
# A loop and not --retry, which starts again from the first byte when the connection is cut;
# --speed-limit drops a connection that has slowed down (seen: 35 MB/s, then under 1). Lower it on a slow link.
until curl -fL --http1.1 --speed-limit 5000000 --speed-time 15 -C - -o "$F.part" "$U"; do sleep 5; done
echo "$(cut -d' ' -f1 "$F.sha256")  $F.part" | sha256sum -c && mv "$F.part" "$F" && chmod 444 "$F"
# then VERSATILES_FILE=<the new name> in ~/shared/.env
cd ~/shared && scripts/deploy.sh --shared
docker service ps pedalons-shared_versatiles        # Running
# then VERSATILES_FILE=<the new name> in ~/staging/.env and ~/prod/.env, and scripts/deploy.sh in
# each: their static-map keeps reading the old file until then. Last, delete the old file.
```

Only `versatiles` and the two static-map restart. osm-route-details keeps the tiles it has on disk for seven days, then asks again
with their ETag, so a new release reaches every route within a week. Check that the new file still says
`"tile_schema":"shortbread@1.1"` (the `tiles.json` the service answers at `/tiles/osm/tiles.json`) before deleting the old one.

**If `versatiles` is down**, osm-route-details serves the tiles it already has and a track on new ground
waits for its surface like during any source outage. To go back to the public server, set
`ORD_TYPOLOGY__URL` to `https://tiles.versatiles.org/tiles/osm/{z}/{x}/{y}` in `docker-compose.shared.yml`.

**The cache volume** of osm-route-details (`pedalons-shared_osm-route-details-data`) has **no cap**:
`ORD_CACHE__DISK_MAX_GB_IGN` is declared by the service but nothing reads it (1.18.0). On 2026-12-08 it
holds 27 GB, 26 of them IGN tiles (0.26 MB each, two per place), and grows by less than 200 MB a week;
importing the history of a team took 6.3 GB in one day. `DiskAlmostFull` warns long before it matters.
Everything there but `generator/` (the team overlays) can be deleted, it is fetched again.

### The contour tiles

The contour lines of the mobile app (ledger `MOB-252`) are vector tiles made by VersaTiles
([versatiles-org/elevation](https://github.com/versatiles-org/elevation), layer `contours`, zooms 4 to 13,
50 m apart at best). The `versatiles` service of the shared stack serves them beside the street tiles, from
`~/shared/data/versatiles/<VERSATILES_CONTOURS_FILE>` (24 GB, not backed up either), and Caddy exposes them at
`https://tiles.pedalons.fr/tiles/contours/{z}/{x}/{y}`. The website does not use them: it computes finer lines
in the browser (ledger `WEB-319`).

**The firewall first**: Swarm publishes the service's port (`VERSATILES_PORT`, 8092) on every interface, as it does
traefik's. If another port is chosen, name it in `TILES_PORTS` in `/etc/default/pedalons-firewall`.

```bash
# 1. as root, from ~/shared: the updated unit also drops 8092 (TILES_PORTS)
install -m 755 scripts/pedalons-firewall.sh /usr/local/sbin/pedalons-firewall.sh
systemctl restart pedalons-firewall.service
iptables -S DOCKER-USER | grep 8092 && ip6tables -S INPUT | grep 8092

# 2. the file. Its address carries no date and its content may change: name it after the day it is downloaded
df -h ~/shared/data/versatiles
cd ~/shared/data/versatiles
F=contour-vector.<date>.versatiles; U=https://download.versatiles.org/contour-vector/contour-vector.versatiles
#    then the download loop and the checksum of « The street tiles » above, with this F and this U

# 3. VERSATILES_CONTOURS_FILE=<that name> in ~/shared/.env, then
cd ~/shared && scripts/deploy.sh --shared
docker service ps pedalons-shared_versatiles        # Running
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8092/tiles/contours/12/2114/1468   # 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8092/tiles/osm/12/2114/1468        # 200
```

`versatiles` restarts, so the street tiles are away for a few seconds (see « If `versatiles` is down » above).

4\. In the host's Caddyfile, inside the existing `tiles.pedalons.fr` block, which also serves the Michelin
basemap, then `systemctl reload caddy`:

```caddyfile
	# The contour lines, and nothing else of that server: not the street tiles, not its TileJSON.
	@contours path_regexp ^/tiles/contours/\d+/\d+/\d+$
	handle @contours {
		reverse_proxy 127.0.0.1:8092 {
			# The site block already sets both: twice, a browser refuses the first.
			header_down -Access-Control-Allow-Origin
			header_down -Cache-Control
		}
	}
```

A tile request carries the visitor's IP and the place they are looking at: give this site no access log.

```bash
# 5. from another machine
T=https://tiles.pedalons.fr
curl -s -o /dev/null -w '%{http_code}\n' $T/tiles/contours/12/2114/1468      # 200
curl -s -o /dev/null -w '%{http_code}\n' $T/tiles/osm/12/2114/1468           # 404
curl -m 5 http://<host>:8092/status                                         # must time out, over IPv6 too
```

A tile without any line answers 204: normal in the plains and at sea. The answers are cacheable for one
day (the site block's `Cache-Control`), so after a new file the phones keep the old lines for up to that long. To stop serving
them, blank `VERSATILES_CONTOURS_FILE` and deploy the shared stack again.

### Elevation and surface along saved tracks

Both come from **osm-route-details** (ledger `API-150`, `OPS-58`), the one source: the backend reads
no DEM tile any more and has no second provider. It reaches the service at
`http://osm-route-details:8080` over `pedalons-shared` (`OSM_ROUTE_DETAILS_URL` overrides it; `%dev`:
`http://localhost:18003`, published by `docker-compose.local.yml`). A save or the planner makes a
`fast` call, for the elevations; if it fails, the track keeps the elevations of its file
(`elevationFallback`) and the save goes through.

The HD catch-up (`ElevationRefreshWorker`) makes one `full` call, with all its sections, and writes
the profile and the surface in the same write, as a document of version 2 in `gpx_tracks.surfaces` /
`gpx_previews.surfaces`, along with `elevation_pipeline` (unless the surface is off, see below). With
`pedalons.elevation.async-hd.enabled=false` the same call runs during the save and nothing is queued;
if it fails, the track simply has no surface yet. A document of version 1, computed before, is read
exactly like a version 2 until the track is recomputed (a save, or the admin retry when its
request was given up; the [catch-up of the fleet](#the-catch-up-of-the-fleet) is done and removed).

- **Waiting**: the API says `PENDING` while the target's `elevation_state` is `PENDING`, and for no
  other reason.
- **IGN down**: in `full` a source outage is a 503, so the surface waits with the profile, through
  the five attempts of the catch-up; after those there is no document, and the API says nothing.
- **A `complete` answer with a Mapterhorn fallback** keeps the FAST profile and retries, but its
  surface is written anyway, on its own, at each attempt. A `partial` answer with a fallback writes
  nothing; a `partial` one without (data missing for good) is written, stretches without a typology as `UNKNOWN`.

`SURFACE_ENABLED=false`: the HD catch-up asks only `elevation` and `summary` and writes no surface,
the documents already stored are still served, and
nothing reads as pending. A track recomputed that way is **not stamped**: `elevation_pipeline` stays
null, which means "to recompute". Nothing picks it up by itself any more (the catch-up of the fleet
is gone): its next save does, so keep the surface on wherever the fleet must stay current. The e2e
stack has it off (`.env.e2e`): nothing in the suite looks at the surface.

**Street edges of the team routes** (ledger `API-198`, lot 1; plan
`docs/plans/archive/2026-11-13-generateur-boucles-equipe-lot1.md`). The `full` call that computes a route's HD
profile (the catch-up, a synchronous save, the backfill below) also asks `options.edges`, and the
write puts them in `gpx_tracks.network_edges` (a `NetworkEdgesDocument`, JSONB, nullable), in the same
transaction as the profile and under the same route lock. Previews, the planner and FAST saves never
ask. The gateway sends the option only when the service's capabilities announce api >= 1.7 with
`data.edges`: **deploy the backend first, then move the `osm-route-details` image** (>= 1.7 in
`docker-compose.shared.yml`, ideally a tagged release), and the edges come with the next catch-ups
within an hour. `NETWORK_EDGES_ENABLED=false` asks and writes none. Missing edges never block a
profile; a save replaces the track rows, so the new ones start without a document and the catch-up
of that save writes it.

#### The network edges backfill

`NetworkEdgesBackfill` (every 5 min) queues the live routes of live teams that are HD at the current
pipeline and have a track without a document, or with one older than `NetworkEdgesDocument.VERSION`,
most recent first, into `elevation_refresh` (`backfill = true`, behind the normal requests). The
worker serves such a row with an **edges-only** call: nothing else changes (no file, no profile, no
GPS push). **Off by default**: `NETWORK_EDGES_BACKFILL_ENABLED=true` to start it,
`NETWORK_EDGES_BACKFILL_PER_HOUR` (default 30 service calls an hour across the backends, a 188 km
slice is one call: about 3.7 days for 2,656 routes) to size it. Watch the memory of
`osm-route-details` (the `OPS-58` figures) while it runs before raising the cap. It stops by itself
while the edges are off or the service announces none (a warning), and what it queued is put off an
hour without using attempts. **Only a release from before the backfill must not see its rows**:
such a release serves a `backfill` row with a full recompute (the route pushed again to the GPS
services, its profile rewritten, no document written, queued again by the next pass), up to the
rows of the 10-minute window (5 at 30 an hour). Hence: switch it on only once the first release that
has it (`API-198`, lot 1) runs alone, and switch it off before rolling back to a release from
before it. Between two releases that both have it, leave it running through the deploys.

- **Follow it**: the log line `Network edges backfill: N queued; left N route(s) (N km); given up
  N`, the gauge `pedalons_network_edges_backfill_remaining`, the counters
  `pedalons_network_edges_documents_total{source,status}` and
  `pedalons_network_edges_failures_total{reason}`, the summary `pedalons_network_edges_document_bytes`;
  `select count(*) from gpx_tracks where network_edges is null;`.
- **Given up** (five failures): the row stays, in the admin list of abandoned requests; the route
  keeps its profile. Retry with `POST /api/admin/elevation-refresh/retry`, as above.
- **Done** is when the log says `Network edges backfill done`.

#### The named features backfill

The named passes, saddles and peaks that name a climb (ledger `API-281`; `osm-route-details` api >=
1.18, `named_features` option). Every track call of an import, a FAST save and an HD catch-up also
asks for them, and the candidates (type, name, elevations, position) are stored in
`gpx_tracks.named_features` and `gpx_previews.named_features` (a `NamedFeaturesDocument`, JSONB):
the relief along the whole track, and the places only within 1 km of a climb's top (ski resort,
town, village, hamlet) or foot (town, village), for ledger `API-282`. Localities are never stored.
The **name is chosen on read** (`ClimbNaming`): the author's waypoint first, else the OSM pass,
saddle or peak at the top of the climb, else a pass on the road up to 1 km ahead of the top and at
its elevation, else the town or village the climb ends in (300 m, DEM elevation within 30 m:
« Côte de Domme », « Montée de Cauterets »; never a hamlet or a ski resort), so a waypoint added later still wins and the thresholds are
tuned without calling the engine again. The gateway sends the option only when the capabilities
announce api >= 1.18 with the table loaded: **deploy the backend first, then move the
`osm-route-details` image**. `NAMED_FEATURES_ENABLED=false` asks none (documents already stored are
still read). A failed call, a service without the table or an unreadable answer never fails an
import: no OSM name, nothing else changes.

`NamedFeaturesBackfill` (every 5 min) takes the tracks of live routes of live teams that are not
`PENDING` (HD, FAST or without a state) and have no document, or one older than `NamedFeaturesDocument.VERSION`, most
recent first, and asks **one `fast` call per track** (a track over about 188 km is several slices)
on its stored points: Mapterhorn only, no IGN budget, no `full` queue, no file rewritten, nothing
pushed to the GPS services, no `elevation_refresh` row, so no constraint with a rolling deploy.
Routes that are `PENDING` get theirs from the HD catch-up; a `FAST` one (the catch-up gave up) is filled
by the backfill. **Off by default**:
`NAMED_FEATURES_BACKFILL_ENABLED=true` to start it once the release runs alone,
`NAMED_FEATURES_BACKFILL_PER_HOUR` (default 120 tracks an hour across the backends) to size it:
about 25 hours for 3,000 tracks (count first: `select count(*) from gpx_tracks g join
team_entities t on t.id = g.route_id where t.deleted = false;`). Watch the memory of
`osm-route-details` (the `OPS-58` figures) while it runs. A transient failure or an answer without a
list ends the pass and writes nothing; a failure that would come back writes a document with status
`error`, tried again only by a new save or a version bump. A GPX-tool preview is not caught up: it
is named at its next save or HD catch-up.

- **Follow it**: the log line `Named features catch-up: N track(s) written (N marked as error), N
  left`; `select count(*) from gpx_tracks g join team_entities t on t.id =
  g.route_id join teams tm on tm.id = t.team_id where t.entity_type = 2 and t.deleted = false and
  tm.deleted = false and (t.elevation_state is null or t.elevation_state <> 'PENDING') and
  (g.named_features is null or (g.named_features->>'v')::int < 1);` (the version is
  `NamedFeaturesDocument.VERSION`).
- **Stop it**: `NAMED_FEATURES_BACKFILL_ENABLED=false`. **Done** is when the log says `Named features
  catch-up done`.
- **Tune the names**: the thresholds are constants of `ClimbNaming`, and no call to the engine is
  needed to change them. They were measured on 2026-12-19 on 2,738 climbs of real routes (figures
  in ledger `API-282`); measure again the same way before moving one.

#### The road classes backfill

The OpenStreetMap class of each road, from which the traffic to expect on asphalt is deduced on
read (ledger `API-337`; `osm-route-details` api >= 1.20, `segments[].road_class`). An HD write stores
it with the surface; `RoadClassesBackfill` (every 5 min) adds it to the tracks saved before: **one
`fast` call per track** on its stored points, the class written into the ways of
`gpx_tracks.surfaces`, everything else in the document left as it was. No IGN budget, no file
rewritten, nothing pushed to the GPS services. It does nothing while the capabilities announce no
`enums.road_class`, which the shared stack does since 2026-12-24 (1.21.0, ledger `OPS-103`).

**Off by default**: `ROAD_CLASSES_BACKFILL_ENABLED=true` once the release runs alone,
`ROAD_CLASSES_BACKFILL_PER_HOUR` (default 120 tracks an hour across the backends) to size it. A
transient failure ends the pass and writes nothing; one that would come back marks the track
`error`, asked again only by a new save. Until a track is caught up its minor roads already say
calm, its main roads say nothing.

- **Follow it**: the log line `Road classes catch-up: N track(s) written (N marked as error), N left`.
- **Stop it**: `ROAD_CLASSES_BACKFILL_ENABLED=false`. **Done** is when the log says `Road classes
  catch-up done`.

#### The route generator

`POST /api/teams/{slug}/route-generator` (ledger `API-198`, lot 3b) proposes routes that favour the
roads a team already rides. The search is not in the backend any more: it is the generator of
**osm-route-details** (api 1.9, the shared stack), which holds a graph of one region (Pays de la
Loire for now) and, per team, an **overlay**: the stretches of that graph the team's saved routes
ride. The backend prepares the overlays **every night** and never on demand; a request only asks the
engine for routes and checks each one cheaply (it decodes, has about the distance asked, starts and
ends where asked, has no jump over 10 km, has sane shares) before the proposals go out with a
`fast` elevation profile each (2.5 s at most, absent otherwise). Nothing is stored and no routing
provider is called.

| Key (`pedalons.route-generator.…`) | Default | What it does |
|---|---|---|
| `enabled` (`ROUTE_GENERATOR_ENABLED`) | `true` | The kill switch: `false` answers `ROUTE_PLANNER_DISABLED` |
| `namespace-key` (`ROUTE_GENERATOR_NAMESPACE_KEY`) | none in `%prod` | The secret of the environment, see below. **Required**: the `%prod` start fails without it, and `docker-compose.yml` restates it with `:?` |
| `rate.max-per-window`, `rate.window-minutes` | `30`, `15` | Requests per person (`ROUTE_GENERATOR_RATE_LIMITED`, 429) |
| `generate-timeout` | `PT35S` | One generation: the engine's budget (30 s since osm-route-details 1.14.0, 8 s before; queue included) plus 5 s; past it `ROUTE_GENERATOR_BUSY`. Raise it with `ORD_GENERATOR__BUDGET_MS` |
| `ascent-budget` | `PT2.5S` | The three `fast` elevation calls of the proposals together; late ones leave the ascent absent |
| `overlay.enabled` (`ROUTE_GENERATOR_OVERLAY_ENABLED`) | `true` | The nightly deposit |
| `overlay.cron` (its hour: `ROUTE_GENERATOR_OVERLAY_HOUR`) | `0 10 2 * * ?` | 02:10 UTC, before the 03:00 to 04:50 jobs. **One hour per environment**: they share an engine that takes one deposit at a time. Production keeps 2, staging sets `ROUTE_GENERATOR_OVERLAY_HOUR=1` (ledger `OPS-106`) |
| `overlay.deposit-timeout` | `PT16M` | One deposit (the engine's hard budget is 900 s; the largest team measured 45 s in November 2026, one took 883 to 891 s in December, 741 s since engine 1.21.1, ledger `API-351`) |
| `overlay.refresh-before-expiry` | `P7D` | An overlay expires after 14 days at the engine; it is deposited again when it expires within this |
| `catalog.enabled` (`ROUTE_GENERATOR_CATALOG_ENABLED`) | `false` | The nightly catalog (ledger `API-207`, lot 7), see below; on in production since 2026-12-22, off on staging |
| `catalog.cron` | `0 10 5 * * ?` | 05:10 UTC, after the deposit and the 03:00 to 04:50 jobs |
| `catalog.pass-budget` | `PT45M` | Past it the pass stops; the cells not done keep the previous night's |
| `catalog.distances-km`, `catalog.seeds`, `catalog.discovery` | `50,80,110`, `3`, `0.25` | The bands, the generations per cell, the cursor |
| `catalog.gravel-min-routes`, `catalog.max-age` | `3`, `P3D` | GRAVEL cells for a team with that many gravel or MTB routes; rows older than this are purged |

The places and the queue of a computation are the engine's own: its `overloaded` is
`ROUTE_GENERATOR_BUSY`. There is no cache, no heap bound and no `GENERATOR_NETWORK_TOO_LARGE` any
more (the keys `max-observations`, `cache.*`, `max-concurrent`, `permit-wait`, `time-budget` and
`build-wait`, and `ROUTE_GENERATOR_MAX_OBSERVATIONS` and `ROUTE_GENERATOR_CACHE_MB`, are gone: they
are ignored and can leave a host's `.env`).

**The secret.** `ROUTE_GENERATOR_NAMESPACE_KEY`: 32 random bytes in base64url, no padding, 43
characters. The engine derives from it the folder of the environment's overlays and the key that
encrypts them, and stores none of it; the backend sends it in a header with every call and never
logs it.

- Generate it once per environment: `head -c32 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=\n'`.
- **It must differ per environment** (`~/prod/.env`, `~/staging/.env`, the workstation's, the e2e
  stack's): two environments with the same key would share their overlays and the engine could not
  tell. It goes in the `.env` of each environment, **never in `~/shared/.env`**, and is saved with
  that `.env`. A malformed key stops the `%prod` start (the start-first deploy then keeps the
  previous backend); a missing one stops the deploy before any container starts.
- `scripts/dev-env.sh` exports it for `mvn quarkus:dev` (empty in `%dev`: every generation then
  answers `GENERATOR_UNAVAILABLE`, with a warning at start). `scripts/e2e.sh` draws one into the
  gitignored `.e2e/namespace-key`; nothing is committed.
- **Rotating it** makes the overlays of the old key unreachable (they expire after 14 days, or go at
  once with `DELETE /v1/generator/overlays` called with the old key) and the new key's overlays
  absent, so until they are deposited every team gets `GENERATOR_NETWORK_NOT_READY` (the cursor at
  discovery needs none). Change the `.env`, deploy, then deposit everything at once, not at the
  next night: `POST /api/admin/route-generator/overlays/refresh` with `{"force": true,
  "dryRun": false}` as a platform admin (about 75 s for the nine largest teams of the bench, in
  series; the answer is 202 and the pass runs in the background).
- The key travels in clear on the `pedalons-shared` network (it appears in no log). An encrypted
  overlay network would change nothing on this single-node Swarm (IPsec covers the VXLAN between
  nodes only); the engine's list of allowed namespaces is the guard instead (ledger `SEC-52`, see
  below). The engine's port 9090 (`/metrics`) is never published.
- **Rotating it, with the list of allowed namespaces set**: the new key's namespace must be listed
  **before** the environment deploys, or its first deposit is refused and every team stays
  `GENERATOR_NETWORK_NOT_READY`. Compute the new ns8 (below), add it to `ORD_ALLOWED_NAMESPACES`,
  `scripts/deploy.sh --shared`, then deploy the environment and run the forced refresh; remove the
  old ns8 once the old overlays have expired.

**The allowed namespaces** (`ORD_ALLOWED_NAMESPACES`, ledger `SEC-52`). Without a list, any
container of the `pedalons-shared` network may call the engine with a key of its own and deposit
under it. `docker-compose.shared.yml` passes `ORD_ALLOWED_NAMESPACES` from `~/shared/.env` to the
engine's `generator.storage.allowed_namespaces`: only the namespaces listed may be **created**;
those already created keep serving, so setting it never interrupts prod or staging.

- **Each environment's ns8**: the backend logs it at start, one `INFO` line « Route generator:
  namespace ns8=1a2b3c4d » (`docker service logs <env>_backend 2>&1 | grep ns8=`). It is the first 8
  hexadecimal characters of `HMAC-SHA256(key, "ord/ns/v1")`, not a secret (32 bits of an HMAC say
  nothing of the key); the engine logs the same label at a first deposit.
- **The value**, in `~/shared/.env`, prod and staging (and nothing else: a workstation and the e2e
  stack run their own engine): `ORD_ALLOWED_NAMESPACES=["1a2b3c4d","5e6f7a8b"]`, **with the
  quotes**: a prefix made only of digits would otherwise be read as an integer and refused. Absent,
  the default `[]` admits every key (the behaviour before `SEC-52`).
- **Recette**: `docker compose -f docker-compose.shared.yml config | grep ALLOWED` shows the list;
  after `scripts/deploy.sh --shared`, a forced refresh of each environment still deposits.

**The nightly catalog** (`RouteGeneratorCatalogJob`, 05:10 UTC, ledger `API-207` lot 7, **off by
default**: `ROUTE_GENERATOR_CATALOG_ENABLED=true` in an environment's `.env` switches it on). For the
usual start of each served team (its default start place, otherwise its location; a team with
neither is skipped), one loop per bearing (8), distance band (`pedalons.route-generator.catalog.distances-km`,
50, 80 and 110 km) and ride type (ROAD, and GRAVEL for a team with at least three gravel or MTB
routes; never MTB): at most 48 cells, each the sane loop of smallest team share among three seeds,
at the default cursor 0.25. So at most 144 generations per team, **in series**, within a pass
budget of 45 minutes (`catalog.pass-budget`; past it the pass stops and the cells not done keep the
previous night's). Measured on staging on 2026-12-22 (graph of France): 194 s for
six teams, three of them served, 33 s for a road-only team and 127 s for one with gravel. Staging and
prod would run at the same hour on the shared engine (`catalog.cron` is per environment). Rows in the table `route_generator_catalog`, one per cell (about 20 MB estimated),
replaced team by team; the rows of a team no longer served and any row older than three days
(`catalog.max-age`) are deleted by each pass. Advisory lock `route-generator-catalog`, idempotent.
Served by `GET /api/teams/{slug}/route-generator/catalog?type=ROAD&distanceKm=50` to whoever may
generate for the team; nothing in the site or the app reads it yet.

| Answer of the engine | Effect on the cell |
|---|---|
| 200 with a sane loop | written |
| 422, or no sane loop | emptied (the previous row no longer matches the graph) |
| 409 `overlay_required` | the whole team keeps its rows, next team |
| 503 `overloaded` | one more try after `Retry-After` (at most 30 s), then the row is kept |
| 504, read timeout | the row is kept |
| `data_unavailable`, unreachable | the pass ends |

- **By hand**: `POST /api/admin/route-generator/catalog/refresh`, platform admin, body
  `{"teamId": null, "dryRun": true}`: 200 with each served team, its ride types and its cells,
  calling the engine for nothing; with `"dryRun": false`, 202 and the pass in the background.
- **Before switching it on in production**: run it by hand on staging and read the length in the
  summary line, then watch the engine's queue (`overloaded` answers to the members' generations)
  during the first nights.
- **Follow it**: the log lines `Route generator catalog: …` (one per team with its reference and
  counts, one summary with the engine calls and the seconds; never a name, a coordinate or a
  polyline), the counter `pedalons_route_generator_catalog_cells_total{outcome}` (`written`,
  `emptied`, `busy`, `timeout`, `failed`), the timer `…_catalog_pass` and the gauge
  `pedalons_route_generator_catalog_last_success`.

**The graph, in the shared stack.** `docker-compose.shared.yml` runs `osm-route-details:1.9.2`
with `./data/osm-route-details-graph` mounted **read only**. A graph is four files built on a
workstation (the graph, the `road` and `gravel` views, the covered polygon: about 125 + 65 + 92 MB
for Pays de la Loire, 1.85 + 0.87 + 1.43 GB for France), named from one stem: `<name>.ordg`, `<name>.road.ordv`,
`<name>.gravel.ordv`, `<name>.poly`, and since 1.14.0 `<name>.ordi`, the prebuilt tile index (`ord-graph-build index`;
without it the service rebuilds the index at each start, seconds for France but 37 minutes and more than the 3G limit
for the planet), plus the two attractor files `<name>.road.orda` and `<name>.gravel.orda` (absent, the attractors are
only unavailable), and since 1.19.0 `<name>.ordn`, the named features (passes, peaks, places, ski resorts) that
`named_features` of `POST /v1/route-details` returns (OPS-84; absent, that option only answers
`named_features_unavailable`). The stem is `ORD_GRAPH_NAME` in `~/shared/.env`, which `scripts/deploy.sh --shared`
already reads; without it the generator is off (the service starts and serves the altitude, and the
generator answers `data_unavailable`, so `GENERATOR_UNAVAILABLE`). `scripts/deploy.sh --shared`
creates `./data/osm-route-details-graph` before `docker stack deploy`: Swarm does not create the source of a
bind mount, and a task whose source is missing does not start (the altitude would go with it).

**Building a graph** (workstation, in a checkout of osm-route-details; France takes about
80 s and 4.4 GB of memory for the graph, 47 s and 6.2 GB for the views, never on the server):
`ord-graph-build build --pbf <extract>.osm.pbf --region <name>` then `ord-graph-build views --graph
<file>.ordg --views road,gravel`; the polygon is the `.poly` Geofabrik publishes beside the extract.
The named features: `ord-graph-build named --pbf <extract>.osm.pbf --graph <file>.ordg --check` writes
`<file>.ordn` beside the graph, from the same extract (it refuses another one); 107 s, 0.7 GB of memory and 43 MB for
France. The table is ODbL-derived: it stays in the service, only single names leave it.
Since 1.9.1 the service maps the files and loads only the tiles around a request, under
`ORD_GENERATOR__MEMORY_BUDGET_MB` (800 by default): the size of the graph no longer drives its memory,
but the page cache must be able to hold the tiles in use, so keep the files on a local disk.

1. Copy the files, mode 0444, into `~/shared/data/osm-route-details-graph/` **under a new
   name** (for instance the date of the data: `pdl-2026-11-16`); never over the files of the graph
   being served, the service has them mapped.
2. Set `ORD_GRAPH_NAME=pdl-2026-11-16` in `~/shared/.env` and run `cd ~/shared && scripts/deploy.sh --shared`.
   The service verifies the files, publishes the new `graph.id` in `GET /v1/capabilities` and
   `generator.enabled`.
   Run the trigger on staging and prod **one after the other**, the second once the first pass has logged
   its summary: the engine takes one deposit at a time and another one waits at most 120 s
   (`generator.deposit.queue_wait_s`) before a 503 that ends its pass. The largest team takes about
   7.5 min (454 s on the planet, 2026-11-21): the staging pass started alongside ended at its first team
   and only the night caught up.
3. **What a new graph does**: every overlay deposited for the old one becomes `stale` and
   generations below discovery answer 409, so `GENERATOR_NETWORK_NOT_READY`, until it is deposited
   again. Do not wait for the night: on each environment run the trigger with `force` (it
   reads the capabilities afresh, so it sees the new graph at once).
4. After 48 hours the engine purges the overlays of the old graph; delete the old files by hand.

**The nightly pass** (`RouteGeneratorOverlayJob`, 02:10 UTC in production, one hour per environment). For each team of every domain, one at
a time: compares the digest of its tracks (one statement) with the `source_digest` of its overlay
at the engine and deposits it again when the overlay is absent, stale, different, or expires within
seven days; deletes the overlay of a deleted team, a team whose route planner is off or whose
domain is inactive. A team without any overlay and no planner costs one cheap status call. A deposit
streams the team's `network_edges` documents (8 at a time from the database, 1 MiB in flight, one
NDJSON line per track with its surface type and its "excluded from generator" flag; a document
that is not current is sent as `null`) in a read transaction of up to 1000 s. The pass writes
nothing in the database, holds a Postgres advisory lock (`route-generator-overlays`) on a
connection of its own so that only one backend runs it during a rolling deploy, and is idempotent:
run it as often as you like. The Swarm overlay network forgets a TCP connection idle for 900 s, so
a heartbeat checks that connection every 5 minutes (`SessionAdvisoryLock`, shared with
`RawTrackBackfill`); if it dies anyway, the log says « the connection holding the advisory lock
died » and the pass stops before its next team. A failed unlock is a warning, never a failed pass.

| Failure at the engine | Effect |
|---|---|
| 503 `overloaded` | wait `Retry-After` (at most 120 s), three tries, then the next team |
| the connection cut while the deposit is sent (how the client sees a 503 or 504 given after the start of the body, ledger `OPS-106`) | cut within 5 minutes: wait 30 s, three tries; later, or after them: the next team |
| 409 `deposit_in_progress`, 504 | the next team |
| 413, 400, an unknown answer | the next team, logged as `ERROR` (a drift between the two repositories) |
| 507, 503 `data_unavailable`, unreachable, the database failing | the pass ends (`ERROR` for 507) |

No failure deletes an overlay: the old one serves until it expires, seven nights later at worst.

- **By hand**: `POST /api/admin/route-generator/overlays/refresh`, platform admin, body
  `{"teamId": null, "force": false, "dryRun": true}`. `dryRun` answers 200 at once with one line per
  team that would be deposited (`DEPOSIT` with `ABSENT`, `STALE`, `CHANGED`, `EXPIRING` or
  `FORCED`), deleted (`DELETE` with `TEAM_GONE` or `PLANNER_OFF`) or kept; without it the answer is
  202 and the pass runs in the background (`started: false` when one already runs on that
  instance). Swagger UI in `%dev`, or `curl` with an admin's token. Use it after a deploy that
  changes the format of what is sent (the digest then differs for everyone), after a new graph, a
  rotated key, a restored database, or to try the engine on the e2e or workstation stack.
- **First start**: the engine ready (image 1.9.2, graph files, `ORD_GRAPH_NAME`), the key in each
  `.env`, the backend deployed; then run the trigger with `force`, rather than wait for the night.
  Until a team's overlay exists it gets `GENERATOR_NETWORK_NOT_READY` below discovery.
- **Follow it**: the log lines `Route generator overlays: …` (one `INFO` per deposit with the team's
  reference, the reason, tracks, edges, megabytes and seconds, one summary per pass; never a name, a
  digest, a key or a coordinate); the counters `pedalons_route_generator_requests_total{outcome}`,
  `pedalons_route_generator_dropped_total{check}` (routes the sanity check refused),
  `pedalons_route_generator_ascent_total{outcome}`,
  `pedalons_route_generator_overlay_deposits_total{outcome}`, the timers
  `pedalons_route_generator_generate`, `…_overlay_deposit` and `…_overlay_pass`, and the gauge
  `pedalons_route_generator_overlay_last_success` (the epoch second of the last pass that was not cut
  short) and `…_overlay_teams_at_risk` (teams whose deposit failed and whose overlay is absent or
  expires within five days), each read by an [alert](#monitoring).
- **Memory of the shared service**: 4G since 2026-12-08 (ledger `OPS-58`), measures in [the table of the limits](#memory).

**The DEM tiles left on disk.** Since phase E the backend reads none: `mapterhorn`,
`ign-lidar-hd-mnt` and `ign-lidar-hd-mns` in each environment's `data/cache` (about 7 GB in
production) serve nothing, and only a release older than phase B would read them. Regenerable, so
remove them by hand once no rollback to such a release is planned, from a root context, in `~/prod`
and `~/staging`. (`tileserver_8080/`, the tiles of the old thumbnail renderer, was removed on
2026-12-01 with `OPS-73`.)

```bash
docker run --rm -v "$PWD/data/cache:/d" alpine rm -rf /d/mapterhorn /d/ign-lidar-hd-mnt /d/ign-lidar-hd-mns
```

#### Phase F: osm-surface and its queue gone

**osm-surface left the shared stack on 2026-11-07** (ledger `OPS-59`): the backend has had no
client for it since ledger `API-150` phase E. Its tile cache volume was removed with it.

**`surface_refresh` and `raw_track_resurface` are dropped by `V85`** (ledger `API-151`), one release
after their entities left (`API-155`, `8563c87c`), so the previous release of the rolling deploy
never misses them. **No rollback below `8563c87c`**: a release up to phase E (`a8eda50d`) maps
`surface_refresh` and does not start without it (`schema-management.strategy=validate`); `V85`
cannot be undone by `--rev` either, Flyway only goes forward. Recreating the tables from `V76` and
`V83` by hand would be the only way back.

During a rolling deploy the previous backend may claim elevation requests, whatever their
`backfill` flag; a target it leaves with `elevation_pipeline` null waits for its next save.

#### The catch-up of the fleet

`RouteDetailsBackfill` (ledger `API-150` phase D) recomputed every route and preview behind
`GpxPipeline.VERSION` from its stored `original.gpx`, behind the normal requests and under an hourly
cap. It ran in production from 2026-11-07, then in staging, and **was removed once both were done**
(ledger `API-151`), with `ROUTE_DETAILS_BACKFILL_ENABLED` and `ROUTE_DETAILS_BACKFILL_PER_HOUR`:
those two are now ignored and can go from a host's `.env`. A route still behind the pipeline (given
up, or left by a deploy) is recomputed at its next save.

Its rows (`elevation_refresh.backfill = true`) may remain, given up after five attempts: the worker
still serves them after the normal requests. To retry them, `POST /api/admin/elevation-refresh/retry`
as a platform admin, body `{"dryRun": true}` first, then `{"dryRun": false}`, per domain
(`?domainId=`, the request's domain otherwise), 100 targets by default (`limit`, 1,000 at most),
repeated until it finds nothing. To see them:

```sql
select last_error, count(*) from elevation_refresh
 where backfill and attempts >= 5 group by 1 order by 2 desc;
```

#### The catch-up of climbs

The climbs of a track are stored with it. `ClimbsBackfill` (ledger `API-352`, every 5 min) detects
again, on the stored points, those of `CLIMBS_BACKFILL_BATCH` tracks (default 200, most recent
first) whose `gpx_tracks.climbs_version` is behind the detector of the release. No call to another
service, no file read or rewritten, nothing pushed to the GPS services, one backend at a time (an
advisory lock). A track whose climbs changed keeps the names it has, and its named features are
marked to be asked again: the names of its **new** climbs come with `NamedFeaturesBackfill`, when
that one is on (`NAMED_FEATURES_BACKFILL_ENABLED`), or with the next save.

- **Stop it**: `CLIMBS_BACKFILL_ENABLED=false`.
- **Follow it**: `Climbs catch-up: N track(s) read again, N with other climbs`, then `Climbs catch-up
  done`. What is left: `select count(*) from gpx_tracks where climbs_version is null;`.

#### The catch-up of raw lines

The **catch-up of raw lines** (ledger `API-149`, phase D; the tracks saved before
`gpx_tracks.raw_geometry` existed, biketeam ones included): `RawTrackBackfill` (every 5 min) reads
the current `original.gpx` of `RAW_BACKFILL_BATCH` routes (default 50, most recent first) and
writes the 2D line of each track, as a save does. No file rewritten, one backend at
a time (an advisory lock: the other one skips the pass). A route whose original is missing or
unreadable, or holds another number of tracks than the route, is given up in
`raw_track_backfill_skip` (with its reason) and never picked again. An unreachable bucket or a
database failure gives nothing up: the pass ends and the next one starts again from the same route
(a write that fails three passes in a row is given up as `ERROR`).

- **Stop it**: `RAW_BACKFILL_ENABLED=false`.
- **Surfaces**: a caught-up route keeps the surface computed on its stored points, until a
  recompute (a save) reads its original again.
- **Follow it**: what is left, `select count(distinct route_id) from gpx_tracks where raw_geometry
  is null;`; given up, `select reason, count(*) from raw_track_backfill_skip group by reason;`. The
  log says `Raw line catch-up done` once nothing is left. To retry the ones given up on an error
  (`ERROR`, a file that broke the parse or a write that kept failing — the log has the cause):
  `delete from raw_track_backfill_skip where reason = 'ERROR';`.

### Store reviewers' demo data

`marketplace-tester@pedalons.fr`, the account given to the Apple, Google and Garmin reviewers, is a
member of two fictional clubs whose content is dated: its registrations pass, the commented ride the
App Review notes point to goes by. `mobile/screenshots/seed.py --target prod --refresh` brings them
back to date every day, without deleting anything (what it does, and why a full rebuild is the
exception: [mobile/screenshots/README.md](../mobile/screenshots/README.md#--refresh--les-données-ne-se-périment-pas)).
It only calls the public API, as the clubs' members, and needs nothing but `python3` (standard
library) on the host.

Its secrets stay outside the checkout, readable by `pedalons` only (`0600`), in
`~/.config/pedalons/store-demo.env`:

```bash
MARKETPLACE_TESTER_PASSWORD=...
SEED_ACCOUNTS=/home/pedalons/.config/pedalons/store-demo-accounts.json
STORE_DEMO_PING_URL=https://hc-ping.com/<uuid>     # optional; a daily check
```

`store-demo-accounts.json` is the `accounts.prod.local.json` a first refresh from a workstation
writes (it resets over SSH the passwords it doesn't know, which the host cannot do to itself):
copy it over once. Create the log directory (`mkdir -p ~/logs`): without it the redirection
fails and cron never starts the script, silently. Then, in `pedalons`'s crontab:

```
0 5 * * * cd /home/pedalons/prod && set -a && . /home/pedalons/.config/pedalons/store-demo.env && set +a && python3 mobile/screenshots/seed.py --target prod --refresh >> /home/pedalons/logs/store-demo.log 2>&1
```

The ping gets `/start`, then success, or `/fail` with the error. A run fails for good — and keeps
failing until someone acts — when the test account is no longer a member of a club (a reviewer left
it; a club admin can neither add nor invite it back, only a platform admin can) or was deleted. Add
it back by hand, or run the full rebuild from a workstation and copy the accounts file again if it
changed.

The account cannot be deleted from the apps: `pedalons.account-deletion.protected-emails` lists it,
and `DELETE /api/users/me` then only signs it out (ledger `API-147`). If it is missing anyway, the
full rebuild recreates it.

### Thumbnail basemaps (static-map)

The thumbnails are drawn on the clients' default basemap, « Route » — `@glandais/cycling-style`
`style-road.json` and `style-road-dark.json` (ledger `OPS-71`). The clients load it from jsDelivr,
pinned on its exact version (`@1.2.0` in `application.properties`, ledger `OPS-83`: a range like `@1`
is cached seven days by browsers, so a release took a week to show); static-map renders the thumbnails from a **copy**,
`styles/cycling-road*.json` (1.1.1, in static-map 1.1.1) in [its repository](https://github.com/glandais/static-map), built into its image, which only changes when
someone replaces it (ledger `OPS-72`; tileserver-gl and its copy under `data/tileserver/` left on
2026-12-01, `OPS-73`). The copy keeps pointing at VersaTiles' tiles, glyphs and `base` sprite and at
the `cyclo` sprite on GitHub Pages, so a release that renames a sprite can still break it — as on 14
September 2026, when the `basics` sprite went away and every thumbnail came out black. static-map no
longer draws such a map: a missing tile, sprite or glyph range answers `502` (« whole map or
nothing », [its `CLAUDE.md`](https://github.com/glandais/static-map/blob/develop/CLAUDE.md)), the backend keeps the old thumbnail and retries later.

To move the copy to a new release (or another style):

1. take `dist/style-road.json` and `dist/style-road-dark.json` of the release
   (`https://cdn.jsdelivr.net/npm/@glandais/cycling-style@<version>/dist/…`) into
   `styles/` of the static-map repository, and check the render in both tones as its `CLAUDE.md`
   says: a `502` names the resource that failed;
2. release it there (tag `vX.Y.Z`, whose workflow publishes the image), and pin that version in
   `docker-compose.yml` here;
3. if the thumbnails look different — compare a few renders of the two versions, 1.1.1 changed at
   most 0.4 % of the pixels and did not —, bump `MapThumbnailRenderer.VERSION`, with a migration recreating the partial index
   `team_entities_thumbnail_behind`, which inlines it (V101 for version 3);
4. deploy each environment (`scripts/deploy.sh`): the commit carries both the static-map version and
   the backend. The thumbnails already drawn are redrawn by the catch-up below; new saves draw on the
   new style at once. static-map writes no tile to disk (its 64 MiB cache is in memory), so nothing
   is left to purge.

Its street tiles are read straight from the planet file of the shared stack (`VERSATILES_DIR` and
`VERSATILES_FILE` in the environment's `.env`, see [The street tiles](#the-street-tiles)), mounted
read-only; a tile the file lacks, the sprites and the glyphs come from the network. Without
`VERSATILES_FILE`, every tile comes from `tiles.versatiles.org`.

#### The thumbnail catch-up

`team_entities.thumbnail_version` records the drawing a route's, ride's or trip's thumbnails were
made with (`MapThumbnailRenderer.VERSION`; null = before the column), as `elevation_pipeline` does
for the GPX pipeline (ledger `API-223`). `ThumbnailBackfill` redraws, every minute, the entities
behind it that have both their light and dark thumbnails, most recent first, under
`THUMBNAILS_BACKFILL_PER_HOUR` (300 by default, per backend: ~28 h for the 8,300 of production in
November 2026). A failure keeps the old thumbnail, delays that entity (15 min, doubled, 24 h at most)
and ends the pass; five failures leave it with its old thumbnail — the admin card « Miniatures de carte » (tab « Maintenance »)
redraws it and stamps it (criteria « en retard » and « abandonnées »; for those alone a failed redraw
keeps the old thumbnail too). Progress is on that card (per domain), in the backend log
(`Thumbnail backfill: … left …`), and in the query below.

Raising the cap only helps up to about 900 entities an hour (staging, 2026-12-08, version 4): they are
drawn one at a time, two pictures each. **Check the room on the backup volume first** (`df -h
<backup-root>` on the backup host): every redrawn picture is a new file for the next snapshot, and the
old ones stay in the previous snapshots for 30 nights. Version 4 weighs about 835 kB a picture, against
250 before: some 7.5 GB for the 4,648 entities of production.

```sql
select count(*) filter (where thumbnail_version is null or thumbnail_version < 2) as behind,
       count(*) filter (where thumbnail_attempts >= 5) as given_up
  from team_entities t
 where deleted = false
   and exists (select 1 from assets a where a.team_entity_id = t.id and a.type like '%THUMBNAIL%');
```

`THUMBNAILS_BACKFILL_ENABLED=false` stops it without a redeploy of the code (an environment variable
of the backend service).

### Changing an environment's network topology

**On a host**, `docker stack deploy` never alters a network that already exists: change its driver,
its options or its labels and the deploy succeeds, reporting nothing, on the old network. For any
such change, remove the stack and wait for its network to be gone before deploying again:

```bash
docker stack rm "$ENV_NAME"    # never followed by `docker volume rm` — that is the data
while docker network inspect "${ENV_NAME}-net" >/dev/null 2>&1; do sleep 2; done
scripts/deploy.sh
```

**On a workstation**, renaming or re-declaring a network makes compose (v5.3.1) drop the old one and
create the new one *during* the run, then fail on `network X was found but has incorrect label
com.docker.compose.network` — it labels the network with the map key but validates against the
resolved name. The run aborts halfway and can leave a container attached to **no network**, which
then fails with a misleading DNS error rather than an obvious one. So for any such change, do not
rely on a single `up -d`:

```bash
docker compose down --remove-orphans   # never -v: it drops the postgres and minio volumes
docker compose up -d
```

After an aborted run, check what a container is actually attached to before believing its logs:

```bash
docker inspect <container> --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}'
docker compose up -d --force-recreate <service>
```

### PostgreSQL major upgrade

Two majors cannot open each other's files, and since 18 the image wants its mount on
`/var/lib/postgresql` (each major under `<major>/docker`), no longer on `…/data`: changing the tag
alone leaves postgres refusing to start, the next deploy taking it down with the rest of the stack
— stop-first, it does not roll. A major therefore lands with a **new volume** in
`docker-compose.yml` (17 → 18: `postgres_data` → `pg_clusters`) and is applied, once per
environment, by `scripts/postgres-upgrade.sh`:

```bash
sudo scripts/backup.sh                 # a fresh snapshot, in case
git pull && ./build.sh                 # the commit with the new image; postgres still runs the old one
scripts/postgres-upgrade.sh            # asks for the environment name
```

It stops backend, frontend and goatcounter, copies **every** database and role with `pg_dumpall`
into a throwaway container of the new image on the new volume, compares the databases, their
extensions and each table's row count on both sides, and only then switches over — `deploy.sh` on a
host, `docker compose up -d postgres` on a workstation. Any failure before the switch drops the copy
and restarts the writers on the old volume. Downtime is the time of the copy, a few minutes.
Until then `deploy.sh` refuses to run: it would start the new major on the new, empty volume, and
the backend would bootstrap a fresh Domain there. **A workstation has no such guard** — a plain
`docker compose up -d` after pulling the commit does exactly that (the data stays in the old
volume; `docker compose down`, then run the script).
`backup.sh` + `restore.sh` would not do: the snapshot holds `$POSTGRES_DB` alone, so GoatCounter
would come back empty.

The old volume is never written to. **Rolling back** is the previous commit, whose file still names
it — losing whatever was written since the switch:

```bash
git checkout <previous commit> && scripts/deploy.sh   # deploy.sh --rev alone keeps the new file
```

Once the new volume has been through a nightly backup, drop the old one
(`docker volume rm ${ENV_NAME}_postgres_data`). A snapshot taken after the switch is a dump of the
new major: restore it with the new image. On a workstation, run the same script on `tribly-local`;
the e2e stack starts on an empty database anyway (`docker volume rm tribly-e2e_postgres_data`).

## Monitoring

A third stack beside the shared one, **`pedalons-monitoring`** (`docker-compose.monitoring.yml`),
deployed from the `~/shared` checkout. It watches every stack on the host; one thing it cannot
watch is the host itself going down, which is why two pieces live **elsewhere**: Healthchecks,
which expects the stack's `Watchdog` alert every 5 minutes, and Gatus on the backup host, which
probes the sites from outside.

| Service | What it does | Memory limit |
|---|---|---|
| prometheus | metrics, 15 days (4 GB at most); evaluates `services/monitoring/prometheus/rules/` | 512M |
| alertmanager | sends the alerts by e-mail, and the `Watchdog` to Healthchecks | 128M |
| node-exporter | the host: disks, memory, load, OOM kills | 64M |
| cadvisor | each container's CPU and memory, against its limit | 256M |
| loki | logs, **14 days** — as the Caddy access log it receives, see below | 512M |
| alloy | ships every stack's container logs and the Caddy access logs to Loki | 256M |
| grafana | dashboards; the only published port (3300) | 1G |

About 2.7 GB of ceilings, 1 GB or so resident. What Prometheus scrapes:

- **the host's Caddy** — requests, 5xx and latency per hostname, i.e. what visitors get, from every
  environment at once. It listens on the host, on `:2020`, and Prometheus reaches it through the
  gateway of `docker_gwbridge`, which `deploy.sh` looks up (`CADDY_METRICS_TARGET` to override);
- **each environment's backend**, `/q/metrics` (Micrometer: JVM, HTTP, the Agroal pool). Found
  through the Swarm API, one target per task — both during a rolling update — on
  `pedalons-shared`, and labelled `env` with the stack's name: a new environment needs no change.
  `/q` is not routed by traefik (only `/api` is), so the endpoint is not public;
- **each environment's PostgreSQL**, through the `postgres-exporter` service of
  `docker-compose.yml` (one per environment, 64M, about 4 MB resident): connections against
  `max_connections`, database size, dead tuples and vacuums per table, locks, checkpoints. Found the
  same way as the backend (job `postgres`, port 9187 on `pedalons-shared`, label `env`). It reads
  the database as `POSTGRES_USER`; the password is its own variable, so no character needs
  escaping. Slow queries are not among them: that needs `pg_stat_statements` preloaded, i.e. a
  PostgreSQL restart (docs/LEDGER_*.md OPS-21);
- node-exporter, cadvisor, and the monitoring services themselves.

The backend logs **JSON** in `%prod` (`quarkus-logging-json`), so a stack trace is one Loki entry
rather than one per line, and its `level` a label. That holds on a workstation's full stack too,
which runs `%prod`: `docker logs` shows JSON there as well.

### Setting it up

In this order — **the firewall first**: Swarm publishes Grafana on every interface, like traefik.

```bash
# 1. firewall: the updated unit also drops Grafana (MONITORING_PORTS, 3300) and Caddy's metrics
#    (HOST_PORTS, 2020) on the public interface
install -m 755 scripts/pedalons-firewall.sh /usr/local/sbin/pedalons-firewall.sh
systemctl restart pedalons-firewall.service
iptables -S DOCKER-USER | grep 3300 && iptables -S INPUT | grep 2020     # ip6tables alike
```

2. **Caddy's metrics**, in the host's Caddyfile — the `metrics` global option (Caddy 2.8+), and a
   site of its own that serves them. No `log` in that site: Prometheus polls it every 30 s.

   ```caddyfile
   {
   	metrics {
   		per_host
   	}
   }

   :2020 {
   	metrics
   }
   ```

   `systemctl reload caddy`, then `curl -s localhost:2020/metrics | grep caddy_http_requests_total`
   lists one `host` per site. Never expose Caddy's **admin** endpoint (`:2019`) instead: it can
   rewrite the configuration.

3. **Healthchecks**: a new check, period 5 minutes, grace 10 minutes. Its ping URL is
   `ALERT_WATCHDOG_PING_URL`.

4. **The `.env` of `~/shared`**: the keys of `services/monitoring/env.example` (Grafana's admin
   password, the SMTP relay of the alerts, the Healthchecks URL). Then:

```bash
cd ~/shared && git pull && scripts/deploy.sh --monitoring
docker stack ps pedalons-monitoring
```

`deploy.sh --monitoring` renders Alertmanager's configuration into `data/monitoring/` (it reads no
environment; the SMTP password and the ping URL go beside it as files), writes Caddy's target,
deploys, and sends `SIGHUP` to the Prometheus, Alertmanager and Alloy that were already running so
that they reload their files. Loki and Grafana read theirs at start only: after changing
`loki.yml` or a provisioning file, `docker service update --force pedalons-monitoring_<service>`.
Dashboards under `services/monitoring/grafana/dashboards/` are picked up within a minute.

5. **Check from another machine**, as for traefik: `curl -m 5 http://<host>:3300` and
   `curl -m 5 http://<host>:2020/metrics` must both time out.

### Grafana

Through an SSH tunnel, never a public hostname:

```bash
ssh -L 3300:127.0.0.1:3300 <host>      # then http://localhost:3300, user admin
```

`GRAFANA_ADMIN_PASSWORD` is only read on Grafana's first start; change the password in Grafana
after. The **Pédalons — vue d'ensemble** dashboard comes from the repository (read-only in the UI:
edit the JSON), and so does **Quarkus Micrometer Prometheus registry** — the dashboard of Quarkus's
LGTM Dev Service, copied unchanged from `quarkusio/quarkus`
(`extensions/observability-devservices/testcontainers/src/main/resources/grafana-dashboard-quarkus-micrometer-prometheus.json`,
commit `94a2ecba6efe`, Apache 2.0): to update it, copy the file again rather than editing it. Its
`instance` variable is a task's IP, which changes with every deploy. Community dashboards import by ID from the UI (*Dashboards → New → Import*) and live
in Grafana's database: *Node Exporter Full* (1860), *JVM (Micrometer)* (4701). Logs are in
*Explore → Loki*: `{stack="pedalons-prod", service="backend"} | json`, or `{job="caddy"} | json |
status >= 500`.

PostgreSQL logs every statement slower than **500 ms** (`command:` of the `postgres` service in
`docker-compose.yml`), without its bound parameters (`log_parameter_max_length=0`: they carry
e-mail addresses and names). To find them: `{stack="pedalons-prod", service="postgres"} |= "duration:"`;
the line gives the time in ms and the SQL text, `$1`, `$2`… in place of the values. No alert reads
them: a slow request shows first as `SlowResponses` or `BackendConnectionPoolExhausted`, and this is
where to look next.

### Alerts

All of them by e-mail, through `ALERT_SMTP_*` — preferably not the relay the application sends
through, whose outage would then silence its own alert. Severity only says how soon to look.

| Alert | Fires when | First look |
|---|---|---|
| `HighErrorRate` (critical) | over 5 % of a site's requests end in 5xx for 5 min | `docker stack ps`, backend logs in Loki |
| `SlowResponses` | a site's p95 above 3 s for 15 min (not `auth.pedalons.fr`: strava-auth-proxy's latency is Strava's) | the dashboard's CPU and connection pool panels |
| `OomKill` (critical) | the kernel killed a process in the last 10 min | `docker stack ps` (`exit (137)`), then [Memory](#memory) |
| `ContainerNearMemoryLimit` | a container's working set (anonymous memory plus swap for osm-route-details and versatiles, whose working set is page cache) above 90 % of its limit for 30 min | raise that limit, or `VARNISH_SIZE` down |
| `DiskAlmostFull` (critical) | a filesystem under 15 % free | `docker system df`, `data/cache`, old images |
| `DiskFillingUp` | a filesystem full within 24 h at the last 6 h's rate | same |
| `HostLowMemory` | under 10 % of the host's memory available for 15 min | `docker stats` |
| `BackendHeapFull` | over 90 % of the heap still live after GC for 15 min | raise `BACKEND_MEMORY`; `jcmd 1 GC.class_histogram` in the backend container says what fills it |
| `BackendConnectionPoolExhausted` | requests waiting for a database connection for 5 min | slow queries, a stuck transaction |
| `PostgresDown` (critical) | an environment's database does not answer its exporter for 2 min | `docker service ps <env>_postgres`, its logs in Loki |
| `PostgresConnectionsHigh` | over 80 % of `max_connections` in use for 10 min (the backend's pool is 30 per task: a rolling update can hold 60) | `select usename, application_name, state, count(*) from pg_stat_activity group by 1, 2, 3` through `docker exec` |
| `RouteGeneratorTeamsAtRisk` | the last nightly pass could not deposit a team whose overlay is absent or expires within five days; its members get, or will get, `GENERATOR_NETWORK_NOT_READY` | the backend's `Route generator overlays: team … skipped` lines in Loki say which and why |
| `RouteGeneratorDepositsStopped` | no whole nightly pass for 50 h (two nights cut short or not started) while the backend runs; switched off on purpose, silence it, it resolves after 7 days | `Route generator overlays: pass ended early` in Loki, then the engine's logs |
| `BackendErrors` (Loki) | more than 10 `ERROR` lines in 10 min, for 5 min | the lines themselves, in Loki |
| `TargetDown` | a scrape target unreachable for 5 min | `docker stack ps` of its stack |
| `BackendMissing` (critical) | an environment scraped in the last day has no backend task for 5 min (`TargetDown` cannot see a target that is gone); resolves a day later — silence it after a deliberate teardown | `docker service ps <env>_backend` |
| `Watchdog` | always — its **absence** is the alert, at Healthchecks | the host, then this stack |

The rules are tested: `promtool test rules` (command at the top of
`services/monitoring/prometheus/tests/pedalons.test.yml`) — mostly for the label matching of the
ratios, where a mismatch makes an alert silently never fire. Backups are not among them: their own
Healthchecks check already covers them (see [Configuration](#configuration)).

### Gatus, on the backup host

The one monitor outside the application host: it probes `https://www.pedalons.fr/api/version`, the
home page, the bare-domain redirect and staging, and mails when one fails three times in a row or
when a certificate expires within 14 days. Its configuration lives in the repository
(`services/monitoring/gatus/`), in the same read-only checkout as `backup-prune.sh` — Gatus reloads it
when the nightly `git reset --hard` changes it:

```bash
cd /opt/pedalons-scripts && git sparse-checkout add services/monitoring/gatus
cd services/monitoring/gatus
cp env.example .env && $EDITOR .env      # GATUS_BIND=<backup-tunnel-ip>, or 127.0.0.1 + SSH tunnel
docker compose up -d && docker compose logs -f   # four "success=true" lines within a minute
```

Nothing watches Gatus itself: a glance at its page now and then (through the tunnel) is the check.

### Privacy

The Caddy access log is read **as Caddy wrote it**, already filtered (see
[Access logs](#access-logs)), and Loki keeps it, like everything else, **14 days** — the promise of
the privacy policy for that log. Don't raise `retention_period` in `loki.yml`, and never point Alloy
at an unfiltered source. The containers' own logs go through the same retention: 14 days, whatever
they may carry — except GoatCounter's lines that dump a hit, visitor IP included, which Alloy drops
(see [Web analytics](#web-analytics-goatcounter), « Logs »).

## Backup and restore

`scripts/backup.sh` pushes each run of a deployed environment into `incoming/` on the backup host;
`scripts/backup-promote.sh`, **on the backup host**, turns each complete push into a dated snapshot
that production can no longer touch; `scripts/restore.sh` brings an environment back from one, on
the same machine or a new one; `scripts/backup-prune.sh` expires old snapshots, on the backup host
too.

Production is backed up nightly to the backup host over a WireGuard tunnel (`<prod-tunnel-ip>` → `<backup-tunnel-ip>`).

### rsync is the only channel

The receiving account's key is restricted to `command="rrsync <root>",restrict,from="<prod-tunnel-ip>"`:
it accepts an `rsync --server` invocation and refuses everything else, confined to one directory.
A compromise of the production host therefore stops at its own backup tree — it cannot read the
other backups on the host — and, within it, at `incoming/` (ledger `SEC-32`): `<root>` and every dated
snapshot belong to `root:<backup-user>`, directories `0750` and files `0440`. The key reads them —
which is how a restore goes through it — but cannot write, delete, rename or re-permission one;
`rrsync` itself honours `rsync --delete`, and only `incoming/`, the account's own, is open to it.
Nor can it read them back in clear: the dump and the secrets are encrypted to a key it does not hold
([Encryption](#encryption)). Four consequences run through the scripts, and none of them are
incidental:

- **the dumps are staged locally** (`/var/backups/pedalons/<env>`) before being pushed — there is no
  remote `cat >`; they are encrypted as they are written, so nothing lands there in clear; the staging
  directory is removed once the run succeeds; a failed run leaves it (mode 700) until the next run
  wipes it on start;
- **production only ever writes `incoming/`**, a mirror it updates in place: `COMPLETE` is removed
  first and written last, holding the snapshot's name;
- **snapshots are made on the backup host** by `backup-promote.sh` (root's crontab, every 15
  minutes): once `incoming/COMPLETE` names the snapshot its `MANIFEST` describes, it copies
  `incoming/` hard-linked against the previous snapshot, owned by root and read-only, checks
  `SHA256SUMS`, and renames it into place. **At most one promotion per 20 hours**
  (`MIN_INTERVAL_HOURS`): the name comes from production and retention keeps a count, so without a
  floor a compromised host could push thirty snapshots in a night and have the prune expire every
  real one. A name must also be later than the last snapshot and not in the future. A manual extra
  run waits for the next window — `MIN_INTERVAL_HOURS=0 backup-promote.sh <backup-root>` promotes it
  at once;
- **retention lives on the backup host** (`backup-prune.sh`, root's crontab there), not in the
  backup script.

### What a snapshot holds

`<root>/<UTC timestamp>/`:

| File | Contents | Why it matters |
|------|----------|----------------|
| `postgres.dump.age` | `pg_dump -Fc` of `$POSTGRES_DB`, encrypted with age | Accounts, teams, rides, routes, posts |
| `minio/` | The object store, verbatim (not encrypted: see [Encryption](#encryption)) | Photos, GPX files, avatars, previews |
| `secrets.tar.gz.age` | `.env`, `data/keys` (JWT keys, FCM service account), `data/storage`, encrypted with age | The JWT keys sign every session and passkey; the service account sends every push; `ENCRYPTION_KEY` decrypts the stored Karoo/Garmin/Wahoo tokens and the per-domain GPS client secrets, `MESSAGES_ENCRYPTION_KEY` the members' messages |
| `MANIFEST` | Timestamp, env, git commit, image tags, file names | Says which commit to rebuild before restoring |
| `SHA256SUMS` | Checksums of the two encrypted archives | Verified by `restore.sh` before it decrypts or destroys anything |
| `COMPLETE` | The snapshot's name, written last into `incoming/` | Promotion waits for it; a dated directory is renamed into place whole, so every snapshot has one |

Postgres is dumped **before** MinIO on purpose: `AssetService` uploads to S3 and only then persists
the row, so a file landing mid-backup leaves an orphan object rather than a row pointing at a
missing one. `pg_dump -Fc` is transactional, and MinIO renames objects into place, so neither needs
the stack stopped.

Only changed MinIO objects cross the wire into `incoming/`, and `backup-promote.sh` hard-links the
unchanged ones to the previous snapshot (`rsync --link-dest`): each dated directory reads as a full
copy but only costs its delta, plus `incoming/` itself — one more copy of the store. Measured on
production: a first snapshot takes ~60 s and 1.7 GB; the next takes ~18 s and near-zero disk.

`.minio.sys/tmp/` is excluded: MinIO stages every write there, so rsync catches files mid-flight and
fails the run with exit 23. The rest of `.minio.sys` is *not* excluded — without `format.json` MinIO
does not recognise its own data. A run that still trips 23/24 (an upload landing during the backup)
gets one more rsync pass before it is called failed.

**Not** in a snapshot, and to be rebuilt by hand: the Docker images (`./build.sh` at the MANIFEST's
commit), `data/cache` (regenerable, just slow).
Nor, by choice, the **`goatcounter` database**: the web analytics are disposable statistics, and a
restore starts them again from empty (see [Web analytics](#web-analytics-goatcounter)). Backing
them up one day would mean rewriting the privacy policy's sentence on backups in the same commit.

### Encryption

The backup host sits at the controller's home, so every snapshot is encrypted at rest, in two
layers:

- **the dump and the secrets are encrypted on production**, with [age](https://age-encryption.org)
  to a public key (`BACKUP_AGE_RECIPIENT`). `pg_dump` and `tar` are piped straight into `age`: neither
  touches the staging disk in clear. The private key is kept **offline**, at
  `<offline-key-location>`: production can write a backup but cannot read one back, and neither can
  the backup host;
- **the whole backup root sits on a LUKS volume** on the backup host
  ([below](#luks-volume-on-the-backup-host)). That is what protects `minio/`: encrypting it on
  production would turn the object store into one opaque archive a night and lose the
  `--link-dest` incrementals.

`backup.sh` refuses to run without `age` or without a valid `BACKUP_AGE_RECIPIENT`: a run that cannot
encrypt fails (and Healthchecks says so) rather than pushing clear text. `restore.sh` restores only
this format — snapshots from before it (clear, or `secrets.tar.gz.gpg`) are not supported.

The key pair is generated **once, on a machine that is not production** (ideally offline):

```bash
age-keygen -o pedalons-backup.key      # prints "Public key: age1..."
```

- the private key (the whole `pedalons-backup.key`, `AGE-SECRET-KEY-1...`) goes to
  `<offline-key-location>`, then the file is deleted; lose it and no snapshot's database or secrets
  can be read again;
- the public key goes into `/root/pedalons-backup.env` on production as `BACKUP_AGE_RECIPIENT`
  (see [Configuration](#configuration)).

On production, `apt install age` (the Debian/Ubuntu package ships `age` and `age-keygen`). Check the
recipient before the first night — this must print nothing and exit 0:

```bash
age -r "$(sed -n 's/^BACKUP_AGE_RECIPIENT=//p' /root/pedalons-backup.env)" </dev/null >/dev/null
```

A new key pair takes effect from the next run; older snapshots stay readable only with the old
private key, so keep it until they have all been pruned (30 nights).

### Configuration

`BACKUP_*` lives in **`/root/pedalons-backup.env`**, not in `.env`: compose hands the whole `.env`
to the backend container (`env_file`), so the destination, the key path and the Healthchecks URL
would end up inside the application — and inside the backup of it. Override the location with
`BACKUP_ENV_FILE`.

```bash
BACKUP_REMOTE=<backup-user>@<backup-tunnel-ip>
BACKUP_REMOTE_PATH=/                     # relative to the rrsync root
BACKUP_SSH_KEY=/root/.ssh/id_pedalons_backup
BACKUP_PING_URL=https://hc-ping.com/<uuid>
BACKUP_AGE_RECIPIENT=age1...             # public key, required (see Encryption)
```

Retention is not set here: it is the second argument of `backup-prune.sh` on the backup host (30 in
the crontab below).

Reading the minio volume needs root, so the backup runs from root's crontab:

```
15 3 * * * cd /home/pedalons/prod && ./scripts/backup.sh >> /var/log/backup/pedalons-backup.log 2>&1
```

and on the backup host, after it — the checkout is refreshed in the same line, so the repository
stays the single source of truth instead of a copy that quietly drifts:

```
30 4 * * * cd /opt/pedalons-scripts && { git fetch -q --depth 1 origin develop && git reset -q --hard FETCH_HEAD ; } ; ./scripts/backup-prune.sh <backup-root> 30 >> /var/log/backup/pedalons-backup-prune.log 2>&1
```

`;` rather than `&&` between the two: a failed fetch must not skip the night's pruning, it just runs
the last version that landed. Promotion runs from the same checkout, every quarter of an hour:

```
*/15 * * * * /opt/pedalons-scripts/scripts/backup-promote.sh <backup-root> >> /var/log/backup/pedalons-backup-promote.log 2>&1
```

It reports to its own Healthchecks check, set in `/etc/default/pedalons-backup-promote` (root,
`0600`): `BACKUP_PROMOTE_PING_URL=https://hc-ping.com/<uuid>`, a daily check — a ping per promotion,
`/fail` when a push is refused. Nothing to promote pings nothing, so a night without a snapshot shows
up as a late check.

The checkout is read-only, shallow and sparse (5 MB, `scripts/` only):

```bash
git clone --depth 1 --single-branch --branch develop --no-checkout \
  https://github.com/glandais/pedalons.git /opt/pedalons-scripts
cd /opt/pedalons-scripts && git sparse-checkout set --no-cone scripts && git checkout develop
```

The obvious shortcut — having `backup.sh` push the prune script along with the snapshot, the way
another backup job on that host copies itself into its own backup — is a trap **here**: root's crontab on the
backup host would then execute a file the production host can overwrite, so a compromised production
host would get root execution on the backup host at 04:30. That is exactly what the `rrsync`
confinement exists to prevent. Pulling from the repository keeps the trust in git, where the
deployment already places it.

Both write into `/var/log/backup/`, which `scripts/pedalons-backup.logrotate` rotates daily and keeps
for 30 days — the same directory, glob and settings the backup host already uses for its other
backup logs, so one rule covers every machine:

```bash
mkdir -p /var/log/backup
install -m 644 scripts/pedalons-backup.logrotate /etc/logrotate.d/backup
logrotate -d /etc/logrotate.d/backup     # dry run
```

The scripts run with `BatchMode=yes` and never prompt, so an untrusted host key fails the run with a
bare `Host key verification failed`. Trust it once, as the user cron runs as.

`BACKUP_PING_URL` gets `/start` before the run and `/fail` (with the run log as the body) on error:
a backup nobody watches stops existing the day it starts failing.

### Setting up a new receiving account

On the backup host, as root — modelled on the host's other backup accounts (placeholders in `<…>`):

```bash
adduser --system --group --home /home/<backup-user> --shell /bin/bash <backup-user>
mkdir -p /home/<backup-user>/.ssh <backup-root>
echo 'from="<prod-tunnel-ip>",restrict,command="rrsync <backup-root>" ssh-ed25519 AAAA... backup-pedalons-prod' \
  > /home/<backup-user>/.ssh/authorized_keys
chown -R <backup-user>:<backup-user> /home/<backup-user>
chmod 700 /home/<backup-user>/.ssh && chmod 600 /home/<backup-user>/.ssh/authorized_keys
# The root and the snapshots are root's; the account writes incoming/ only (SEC-32).
chown root:<backup-user> <backup-root> && chmod 750 <backup-root>
mkdir -p <backup-root>/incoming && chown <backup-user>:<backup-user> <backup-root>/incoming && chmod 700 <backup-root>/incoming
```

Check the restriction actually bites — this must fail:

```bash
ssh -i /root/.ssh/id_pedalons_backup <backup-user>@<backup-tunnel-ip> 'ls /'
# /usr/bin/rrsync error: SSH_ORIGINAL_COMMAND does not run rsync
```

### LUKS volume on the backup host

`<backup-root>` is the mount point of a LUKS container: a file on the backup host's disk, never
unlocked at boot. As root on the backup host, once — `<backup-root>` must be empty and unmounted:

```bash
touch <backup-root>.luks && chattr +C <backup-root>.luks    # btrfs: no copy-on-write, before any data
fallocate -l 55G <backup-root>.luks
cryptsetup luksFormat --type luks2 <backup-root>.luks        # passphrase -> <offline-key-location>
cryptsetup open --allow-discards <backup-root>.luks backup-pedalons
mkfs.ext4 /dev/mapper/backup-pedalons
chattr +i <backup-root>                                      # the bare mount point: unwritable
mount /dev/mapper/backup-pedalons <backup-root>
chown root:<backup-user> <backup-root> && chmod 750 <backup-root>
mkdir <backup-root>/incoming && chown <backup-user>:<backup-user> <backup-root>/incoming && chmod 700 <backup-root>/incoming
cryptsetup luksHeaderBackup <backup-root>.luks --header-backup-file /root/pedalons-backup.luks-header
```

- **`chattr +i` on the bare mount point** is what keeps a locked volume from filling up in clear:
  while nothing is mounted there, the night's `rsync` fails instead of writing to the host disk;
- **`--allow-discards`** lets TRIM from ext4 reach the SSD, so deleted snapshots do not linger on
  it;
- **the header backup** goes to `<offline-key-location>` and is then deleted from the host: a damaged
  LUKS header makes the whole volume unreadable, passphrase or not.

There is deliberately **no `crypttab` or `fstab` entry**: the passphrase is never stored on the
host. After every reboot, unlock it by hand over SSH:

```bash
cryptsetup open --allow-discards <backup-root>.luks backup-pedalons && mount /dev/mapper/backup-pedalons <backup-root>
```

Until then each night's backup fails, and Healthchecks says so; `backup-prune.sh` finds an empty
directory and removes nothing, and `backup-promote.sh` finds no `incoming/`.

**Enlarging it** works while it is mounted (40 → 55 GB on 2026-12-08, before the thumbnails of ledger
`API-255`; 55 → 100 GB on 2026-12-21, at 96 % full). Here from 55 GB, by 45; the offset is the
current size of the file (`stat -c %s`):

```bash
fallocate -o 55G -l 45G <backup-root>.luks                   # appends, never touches what is there
losetup -c "$(losetup -nO NAME -j <backup-root>.luks)"
cryptsetup resize backup-pedalons                            # asks for the passphrase: run it in `ssh -t`
resize2fs /dev/mapper/backup-pedalons
df -h <backup-root>
```

### Restoring

Everything but `--list` needs the private key. Bring it from `<offline-key-location>` into a file on
a RAM-backed filesystem, for the duration of the restore only, and point `BACKUP_AGE_IDENTITY` at
it:

```bash
install -m 600 /dev/null /dev/shm/pedalons-backup.key
$EDITOR /dev/shm/pedalons-backup.key         # paste the AGE-SECRET-KEY-1... line
export BACKUP_AGE_IDENTITY=/dev/shm/pedalons-backup.key

scripts/restore.sh --list                    # the promoted snapshots (not incoming/)
scripts/restore.sh                           # restore the newest complete one (asks to confirm)
scripts/restore.sh --snapshot 2026-07-24T031500Z

rm /dev/shm/pedalons-backup.key              # as soon as the restore is done
```

The restore pulls the snapshot to a local directory, verifies its checksums, then decrypts the
secrets and the whole dump once to prove the key matches — all **before** touching anything. Only
then does it take the stack down, drop the current postgres and minio volumes, and repopulate them;
the dump is decrypted in flight into `pg_restore` and never written in clear. It refuses a snapshot
with no `COMPLETE` marker, and refuses one from another `ENV_NAME` unless `--force`.

It follows the stack wherever it runs. On a host (a swarm) it removes the stack and redeploys it
through `scripts/deploy.sh --hold-app` — Swarm cannot start part of a stack, so backend and frontend
come back at zero replicas, or the backend would bootstrap a fresh Domain on the empty database
before the dump lands; goatcounter too, until `goatcounter-init.sh db` recreates its empty database
after `pg_restore`. On a workstation it is `docker compose down -v`, then `up`. **In production,
finish with `scripts/goatcounter-init.sh site`**, from a terminal: the analytics site and its
account are not in the backup.

It needs only `rsync`, `age` and `docker`, no root. The objects go back as `root:root` — the user
MinIO runs as — through `docker cp` on a workstation, and on a host, where a service scaled to zero
leaves no container to copy into, through a throwaway container mounting the volume. Writing into
`/var/lib/docker/volumes` directly would stamp them with the restoring account's uid.

On a **new host**, the order matters — you need `.env` before anything else can read its own config:

```bash
# git-lfs holds the help centre's pictures, which build.sh requires; the store captures stay out
apt install git-lfs
GIT_LFS_SKIP_SMUDGE=1 git clone <repo> ~/prod && cd ~/prod
git config lfs.fetchinclude 'frontend/src/pages/help/captures/*'
git lfs install --local && git lfs pull

# 0. age, and the private key on a RAM-backed file (see above)
apt install age
export BACKUP_AGE_IDENTITY=/dev/shm/pedalons-backup.key

# 1. secrets first: no .env yet, so pass the coordinates in the environment
BACKUP_REMOTE=<backup-user>@<backup-tunnel-ip> BACKUP_REMOTE_PATH=/ \
BACKUP_SSH_KEY=/root/.ssh/id_pedalons_backup \
  scripts/restore.sh --secrets-only

# 2. the firewall unit (see "Only Caddy may reach traefik"), the swarm, the shared stack, then
#    the images
docker swarm init
cd ~/shared && scripts/deploy.sh --shared
cd ~/prod && ./build.sh            # at the commit recorded in MANIFEST

# 3. the data, then drop the key
scripts/restore.sh
rm /dev/shm/pedalons-backup.key
```

`/root/pedalons-backup.env` is not in the snapshot: recreate it (with `BACKUP_AGE_RECIPIENT`) before
the next night's backup.

The script ends by printing row counts, the object count and the status of `GET /api/config`. The
last check is manual and the one that matters: open the site and confirm an existing photo renders —
that path goes MinIO → imgproxy → varnish, so it proves the objects came back, not just the rows.

**Objects older than the database keep their metadata.** Storage re-encodes every image on write,
and `AssetMetadataBackfill` re-encodes those stored before it did, one `assets.metadata_pending` row
at a time (ledger `API-43`). `restore.sh` takes the dump and the objects from the same snapshot, so
the flags match the files. If the MinIO volume ever comes from an older copy than the database — a
snapshot taken before the backfill had finished, laid under a database where it has — the photos
come back with their EXIF and GPS position, and nothing flags them again. Flag them by hand, and
the backfill (every 5 minutes) rewrites them:

```sql
UPDATE assets SET metadata_pending = true
WHERE content_type LIKE 'image/%' OR type IN ('LOGO', 'IMAGE', 'ATTACHMENT');
```

Not after an ordinary restore: each pass is a lossy re-encode, so an image already clean only loses
quality. GPX files need nothing — `GpxSanitizationBackfill`'s marker lives in the bucket, so a
restored bucket comes back without it and the next nightly pass checks them all again.

Flyway replays any migration newer than the dump on the next boot, so restoring an old snapshot
under a recent image works; the reverse does not, which is why the MANIFEST records the commit. An
image older than the snapshot fails at boot, in a crash loop, with:

```
FlywayValidateException: Detected applied migration not resolved locally: 26.
```

The restore itself succeeded in that case — the data is in place and the script correctly refuses to
report success, since `/api/config` never answers 200. Rebuild at the MANIFEST's commit
(`./build.sh`) and `scripts/deploy.sh`; nothing needs to be restored again.

#### Restore drill from another machine

The restricted key only allows the production host in (`from=`), so a drill elsewhere reads the same
store through an ordinary SSH account on the backup host — `BACKUP_REMOTE_PATH` is then the real
path instead of `/`. `--force` is what lets a `pedalons-prod` snapshot land in a differently-named
local environment:

```bash
cat > /tmp/drill.env <<'EOF'
BACKUP_REMOTE=root@<backup-host-lan-ip>
BACKUP_REMOTE_PATH=<backup-root>
EOF
BACKUP_ENV_FILE=/tmp/drill.env BACKUP_AGE_IDENTITY=/dev/shm/pedalons-backup.key scripts/restore.sh --force
```

The backup host's LUKS volume must be open, and the private key is needed here too — delete it
from `/dev/shm` afterwards.
