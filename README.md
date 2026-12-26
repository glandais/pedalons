# Pedalons - Cycling Team Management Platform

Multi-tenant web platform for cycling teams to organize rides, trips, manage GPX routes with interactive maps, and communicate.

| Module | Stack | Read |
|---|---|---|
| `backend/` | Java 25, Quarkus 3.39.x, PostgreSQL 18 + PostGIS | [backend/README.md](backend/README.md) |
| `frontend/` | TypeScript 7 (tsgo), React 19, Vite 8, Mantine UI 9, server-side rendered | [frontend/README.md](frontend/README.md) |
| `mobile/` | Flutter, Dart, Riverpod 3 | [mobile/README.md](mobile/README.md) |
| `karoo/` | Kotlin, Jetpack Compose, ktor-client-karoo | [karoo/README.md](karoo/README.md) |
| `garmin-app/` | Monkey C, Connect IQ SDK | [garmin-app/README.md](garmin-app/README.md) |

The thumbnail renderer, static-map, has [its own repository](https://github.com/glandais/static-map); the stack runs its published image.

The API is OpenAPI 3.1, contract-first: the backend build writes `contracts/openapi.yaml` and
`openapi.json`, and the clients are generated from them. External applications read the same
contract from the API and sign members in through OAuth — see [API and OAuth](#api-and-oauth).

## Quick Start

The usual workstation runs the backing services in Docker and the backend and frontend from source.

**Prerequisites**: Docker 24+ with Compose 2.20+, Java 25+ and Maven 3.9+, Node.js (version in
`frontend/.nvmrc`) and pnpm (pinned by `packageManager` in `frontend/package.json` — `corepack enable`
honours it), openssl,
[mkcert](https://github.com/FiloSottile/mkcert).

### 1. Clone and write the `.env`

```bash
git lfs install                    # once per machine: the help centre's pictures and the tests' map tiles are in Git LFS
git clone git@github.com:glandais/pedalons.git tribly
cd tribly
cp .env.example .env
```

Then, in `.env`:

- **uncomment the workstation block at the bottom** (`ENV_NAME=tribly-local`, `COMPOSE_FILE`, the
  mailpit `QUARKUS_MAILER_*`) — it is what makes this checkout a workstation, and it is not optional:
  see [below](#the-env-on-a-workstation-and-on-a-server);
- **replace every `########`**: `POSTGRES_PASSWORD`, `MINIO_ROOT_PASSWORD` and `MINIO_SECRET_KEY`
  (**equal** — the second is how the backend logs into the first), `ENCRYPTION_KEY`
  (`openssl rand -base64 32`; change it later and the stored GPS-service tokens stop decrypting),
  `IMGPROXY_KEY` and `IMGPROXY_SALT` (`openssl rand -hex 32` for each),
  `PEDALONS_BOOTSTRAP_ADMIN_EMAIL` and `_DISPLAY_NAME` (any value: they only matter to the
  [full stack](#running-the-full-stack-locally)).

Everything else has a working default.

### 2. Start the backing services

```bash
docker compose up -d   # postgres, MinIO, imgproxy, varnish, osm-route-details, static-map, mailpit
```

Everything is up in seconds. Mail, whatever its recipient, lands in mailpit:
http://127.0.0.1:8025. Route computation and address search are not containers: the backend calls
Stadia Maps with `STADIAMAPS_API_KEY` from `.env` (`scripts/dev-env.sh` exports it to dev mode);
without it the planner cannot compute a route and the forms find no address, everything else
works. The search bar on the maps needs no key: Stadia Maps lets `localhost` through on its own
(strict quota).

### 3. Start the backend

```bash
cd backend
./generate-keys.sh             # once: the dev/test JWT key pair, in backend/keys/
source ../scripts/dev-env.sh   # the stack's postgres + MinIO credentials, nothing else
mvn quarkus:dev                # http://localhost:8080/api, Swagger UI on /q/swagger-ui, contract on /api/openapi
```

The ports it talks to, why `dev-env.sh` exports so little, and how to log in as the dev admin are in
[backend/README.md](backend/README.md#getting-started).

### 4. Start the frontend

```bash
cd frontend
mkcert -install && mkcert localhost 127.0.0.1 <your LAN IP>   # once, see below
echo 'VITE_API_TARGET=http://localhost:8080' >> .env          # else /api goes to staging
pnpm install
pnpm dev                                                      # https://localhost:5173
```

Without the certificates Vite falls back to plain HTTP: the site loads, but passkeys and emailed
links (both built on `https://localhost:5173`) don't work. Without `VITE_API_TARGET` the dev server
proxies to `https://staging.pedalons.fr`, which is all front-end work needs. Details:
[frontend/README.md](frontend/README.md#https-setup-required-for-webauthnpasskeys).

### The `.env`, on a workstation and on a server

There is **one** `.env`, never committed, and one template for both uses. Compose reads it on a
workstation, `scripts/deploy.sh` on a host, and `docker-compose.yml` hands the whole file to the
backend container through `env_file` — which is why anything that has no business inside the
application has no business in it either (the `BACKUP_*` settings live in
`/root/pedalons-backup.env`, see [Backup and restore](docs/OPERATIONS.md#backup-and-restore)).

A workstation and a deployment differ in six keys, and only those:

| Key | Deployment | Workstation |
|---|---|---|
| `ENV_NAME` | `pedalons-prod`, `pedalons-staging` | `tribly-local` |
| `COMPOSE_FILE` | *unset* — `docker-compose.yml` alone | `docker-compose.yml:docker-compose.local.yml` |
| `QUARKUS_MAILER_*` | the Scaleway TEM SMTP relay | `mailpit` / `1025`, TLS and login `DISABLED` |
| `PEDALONS_BOOTSTRAP_DOMAIN` / `_BASE_URL` | the public hostname, `https://…` | `localhost` / `http://localhost:8090` (full stack only) |
| `HTTP_PORT` | 8090 prod, 8089 staging, behind Caddy | anything free |
| `ROUTE_GENERATOR_NAMESPACE_KEY` | its own random secret (43 base64url characters) | another one, never the deployment's |

- **`ENV_NAME` names the stack** — containers, network, image tags, and the postgres and minio the
  backup scripts look up. A local stack called `…-prod` is indistinguishable from the real one in
  `docker ps` and to `scripts/restore.sh`.
- **A local stack must not be able to send mail.** The containers run the `%prod` Quarkus profile
  wherever they run, and its only way out for mail is the relay named by `QUARKUS_MAILER_*`. After a
  biketeam migration the local database holds thousands of real member addresses, and one OTP or
  team invitation is enough to reach them.
- **`COMPOSE_FILE` adds the workstation overlay**, `docker-compose.local.yml`: mailpit, the
  the osm-route-details a host gets from its shared stack, static-map (the thumbnail renderer, a published image, on 127.0.0.1:18004), the loopback ports dev mode talks to, and an
  `app` profile on `backend`/`frontend`/`traefik` so that a plain `docker compose up -d` starts the
  backing services alone. A deployed `.env` has no `COMPOSE_FILE`, which is why the overlay is a
  separate file rather than a profile. Its header comment lists what it changes.

## Running the full stack locally

The same `docker-compose.yml`, run from the built images — for testing a build. It needs the
production JWT key pair, which `docker-compose.yml` mounts from `data/keys/`:

```bash
data/keys/generate-keys.sh   # once
./build.sh && docker compose --profile app up -d
```

The site is then on `http://localhost:${HTTP_PORT}`, and its bootstrap domain is the `.env`'s
`PEDALONS_BOOTSTRAP_*`, not the `%dev` one: set them to `localhost` / `http://localhost:8090` (see
the table above). `--profile app` is what pulls in `backend`, `frontend` and `traefik`; put
`COMPOSE_PROFILES=app` in the `.env` if this machine mostly runs the full stack.

A workstation stays on plain `docker compose`, not Swarm, and runs no separate shared stack: the
overlay turns traefik back to the Docker provider, binds it to the loopback, and declares the
`shared` network as an ordinary project network. Nothing to start beforehand.

## Default domain and platform admin

Every request finds its tenant from the `Host` header. On startup the backend creates a default
`Domain` and a `PLATFORM_ADMIN` `User` if they don't yet exist (idempotent — see
`BootstrapService`), from `pedalons.bootstrap.*`:

| Variable | `%dev` value | Elsewhere |
|----------|---------|---|
| `PEDALONS_BOOTSTRAP_ENABLED` | `true` | `true` |
| `PEDALONS_BOOTSTRAP_DOMAIN` | `localhost` | required in `.env` |
| `PEDALONS_BOOTSTRAP_DOMAIN_NAME` | `Pedalons Dev` | required in `.env` |
| `PEDALONS_BOOTSTRAP_BASE_URL` | `https://localhost:5173` | required in `.env` |
| `PEDALONS_BOOTSTRAP_ADMIN_EMAIL` / `_DISPLAY_NAME` | `%dev.pedalons.bootstrap.admin-*` in `application.properties` | required in `.env` |

The values are read once, when the row is created; later edits go through the admin UI. The admin
has no password — first login is by OTP (in mailpit, on a workstation) or passkey.

Browsing through a *second* hostname — a LAN IP, to test the site from a phone — needs its own
`domains` row. From a [`psql` prompt](#running-sql):

```sql
INSERT INTO domains (id, domain, name, base_url, single_team, active, deleted, created_at, updated_at, version)
VALUES (
    (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT * 1000000 + (RANDOM() * 999999)::INT,
    '192.168.50.20',               -- domain: matched against Host / X-Forwarded-Host
    'Pedalons',                    -- name: shown in emails, the UI, WebAuthn prompts
    'https://192.168.50.20:5173',  -- base_url: prefix of email and calendar links
    false,                         -- single_team: if true, the domain has only one team
    true,                          -- active
    false,                         -- deleted
    NOW(), NOW(), 0
);
```

A known host answers `curl -s -H 'Host: 192.168.50.20' http://localhost:8080/api/config` with
`200`, an unknown one with `404 DOMAIN_NOT_FOUND`.

## Development

| Task | Command |
|---|---|
| Format every module (or one: `backend`, `frontend`, `mobile`, `karoo`, `garmin-app`) | `./format.sh [module]` |
| Full local gate, mirroring CI (backend tests only with `--backend-tests`) | `./check.sh` |
| Regenerate the API contract, then the clients | `mvn package -DskipTests` in `backend/`, `pnpm generate-api` in `frontend/` |
| Regenerate UI route paths, AASA, Android deeplinks from `contracts/routes.yaml` ([docs/APP_LINKS.md](docs/APP_LINKS.md)) | `pnpm generate-routes` in `frontend/` |
| Regenerate the business colour tables from `contracts/brand-colors.yaml` ([docs/BRANDING.md](docs/BRANDING.md)) | `pnpm generate-brand-colors` in `frontend/` |

`format.sh` fails loudly when a toolchain is missing rather than skipping the module. Run it before
committing, and include its output in the commit. Each module's tests, lint and build commands are
in its own README.

## Project Structure

```
tribly/
├── backend/  frontend/  mobile/  karoo/  garmin-app/   # see the table above
├── contracts/        # OpenAPI specification, UI routes (routes.yaml), brand colours
├── services/         # Docker service configs (Varnish, monitoring)
├── scripts/          # dev-env, deploy, backup/restore, e2e, code generation
├── docs/             # Ledger (docs/ledger/, indexed by LEDGER_NEXT.md), plans, the operations runbook
├── privacy/          # Privacy policy, terms and support pages (served by the site, bundled in the app)
├── assets/           # Logo and icon sources (see docs/BRANDING.md)
├── data/             # Runtime data of the stack (keys, storage, cache)
├── docker-compose.yml         # One deployed environment (prod, staging, ...): a Swarm stack
├── docker-compose.local.yml   # Workstation overlay. Never deployed
├── docker-compose.e2e.yml     # End-to-end test stack (scripts/e2e.sh)
└── docker-compose.shared.yml  # Services shared by every environment on a host
```

## Running SQL

One PostgreSQL container per environment. Read its credentials from the container's own
environment, which keeps them out of your shell history. On a workstation it is
`${ENV_NAME}-postgres`; on a host it is a Swarm task, with no fixed name, so look it up by its
service:

```bash
PG="${ENV_NAME}-postgres"                                                                 # workstation
PG="$(docker ps -q --filter "label=com.docker.swarm.service.name=${ENV_NAME}_postgres")"  # host

docker exec -it "$PG" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker exec "$PG" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "SELECT domain, name, active FROM domains;"'
```

A workstation also publishes `127.0.0.1:${POSTGRES_HOST_PORT:-5432}`, so any SQL client of yours
can connect with the `.env` credentials; the stack ships none. A host publishes nothing (see
[Only Caddy may reach traefik](docs/OPERATIONS.md#only-caddy-may-reach-traefik)).

Use `-v ON_ERROR_STOP=1` for anything that writes: without it `psql` reports the error and carries
on, so a failed script looks like it succeeded. And on tables backing a JPA entity, maintain the two
columns Hibernate otherwise manages:

- `updated_at` — set it to `NOW()` on every UPDATE;
- `version` — optimistic locking: **increment it on every UPDATE**, or an entity already loaded in
  memory can silently overwrite your change the next time it is persisted.

IDs are TSIDs (`bigint`), not sequences: generate one inline with
`(EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT * 1000000 + (RANDOM() * 999999)::INT`.

## Deployment and operations

A host runs one shared stack (`docker-compose.shared.yml`:
osm-route-details for the elevation profile and surface of routes, versatiles for its street tiles, on the `pedalons-shared` network) plus one `docker-compose.yml` stack per environment, behind Caddy.
Route computation and geocoding are bought from Stadia Maps, with a key per environment; the
maps' search bar calls Stadia Maps from the browser, authenticated by the page's domain, so a new
hostname has to be declared on their dashboard.
Production is backed up nightly by `scripts/backup.sh`, and `scripts/restore.sh` brings an
environment back from a snapshot.

The runbook — deployment, access-log redaction, the Stadia Maps key and domains, network changes,
backup configuration and restore — is in **[docs/OPERATIONS.md](docs/OPERATIONS.md)**. Read its
[Deployment](docs/OPERATIONS.md#deployment) section before touching networks or the compose files.

### Bootstrapping a new deployment

A brand-new database needs no SQL: the backend creates the domain and the platform admin named by
the `.env`'s `PEDALONS_BOOTSTRAP_*` (see [Default domain and platform admin](#default-domain-and-platform-admin)).
Log in as that admin (OTP or passkey) and use the admin UI (`/admin`: dashboard, domains, teams,
users) for everything after.

With bootstrapping disabled (`PEDALONS_BOOTSTRAP_ENABLED=false`) you need a domain before you can
register a user, and a user before anyone can be an admin. Break the cycle with SQL, once:

1. **Create the domain** — the `INSERT` [above](#default-domain-and-platform-admin), with your
   hostname and `https://` base URL.
2. **Register a user** through the normal signup flow. This sends a verification email, so the
   mailer must work: Scaleway TEM refuses a `FROM` whose domain is not verified (SPF, DKIM, MX) and
   credentials that are not a project id + IAM secret key with `TransactionalEmailEmailFullAccess`.
   A refused message surfaces as a 500 on `/api/auth/register`, with the SMTP reply in the backend
   log.
3. **Grant the platform admin role**:

   ```sql
   UPDATE users
      SET platform_role = 'PLATFORM_ADMIN',
          updated_at    = NOW(),
          version       = COALESCE(version, 0) + 1
    WHERE email = 'your-email@example.com'
      AND deleted = false;
   ```

   No re-login is needed: the role is not in the JWT, `AdminInterceptor` reads it from the database
   on every request. It lives on `users`, which is scoped by `domain_id`: despite the name, you are
   an admin *of that domain* — a second domain needs a fresh account and a fresh `UPDATE`.

## API and OAuth

The API is the one the site and the apps use — there is no separate public API, no versioned
path and no stability promise beyond the contract's own semver (`GET /api/version`). An external
application can call it for a member all the same:

- **The contract is served by the API**: `GET /api/openapi` (YAML), `/api/openapi.json`,
  `/api/openapi.yaml`, on every site. It is `contracts/openapi.yaml`, file downloads included
  (tag `Downloads`: GPX, FIT, documents, images, avatars — follow the URLs the API returns rather
  than build them).
- **Each operation of the contract says which scope it needs**, in `x-oauth-scope` (ledger `API-278`, contract
  `21.10.0`): see [below](#the-scope-of-each-operation).
- **Every secured operation takes `Authorization: Bearer <access token>`**, and an application
  gets that token through OAuth 2.0, authorization code flow with PKCE (ledger `API-199`).

### The OAuth flow

**Declare the application first** (ledger `API-201`): signed in on the site, open Profile > Devices and
services > My applications (`/profile/devices/applications`) and declare it — a name (60 characters, shown on the
consent screen, never « Pédalons »), and one to five return addresses (`redirect_uri`). The `client_id` is
**generated** (`pdl_` and 32 hexadecimal characters) and cannot be changed; ten applications per account. No client
secret, no registration endpoint (RFC 7591): the clients are public, and PKCE (`S256`) is mandatory — it is what
keeps a code useless to anyone but the application that asked for it. A return address is one of:

- `https://…` (the host is lowercased and `:443` dropped when it is declared; the rest is kept as is);
- `http://127.0.0.1/…` or `http://[::1]/…`, the loopback of a desktop or command-line application: declared without
  a port, **any port** is accepted in the request (RFC 8252 §7.3); `localhost` is refused;
- a private scheme named after a reversed domain, `com.example.app:/callback` (at least one dot; `fr.pedalons` is
  reserved).

No fragment, no `user@`, no executable scheme. At authorization the `redirect_uri` is compared **exactly**, byte for
byte, with the declared ones (case included, the loopback port apart): send what « My applications » shows. The
platform does not vet declared applications: the consent screen says so, shows the registered name and identifier
and where the code goes, and never names the person who declared it.

1. Send the member's browser to the **site** (not the API):

   ```
   https://<site>/oauth/authorize?response_type=code
     &client_id=pdl_0123456789abcdef0123456789abcdef
     &redirect_uri=https%3A%2F%2Fapp.example.org%2Fcallback
     &code_challenge=<BASE64URL(SHA-256(code_verifier))>
     &code_challenge_method=S256
     &state=<opaque>
     &scope=read%20participate
   ```

   **`scope` is required** (ledger `API-270`, contract `21.0.0`): a space-separated list of the seven scopes below,
   lowercase, case-sensitive. A missing, empty or unknown scope is a `400 OAUTH_SCOPE_INVALID` shown on the page,
   never a redirect. Add `openid` (and a `&nonce=<opaque>`) to also get an `id_token`; no `openid` means no
   `id_token`. `response_mode`, if present, must be `query`. `prompt=none`, `prompt=consent`,
   `prompt=login` and `max_age` are supported (see [Asking for a fresh sign-in](#asking-for-a-fresh-sign-in));
   `select_account`, `create` and any other value are refused (`400 OAUTH_REQUEST_UNSUPPORTED`) rather than ignored.

   **Scopes.** Three identity scopes, independent of each other, and four data scopes forming a ladder, each one
   including the previous (the member's roles are the same ladder):

   | Scope | Opens |
   |---|---|
   | `openid` | the `id_token` and `userinfo` (`sub`) |
   | `profile` | `userinfo`: `name`, `picture`, `locale`, `zoneinfo`; reading and changing one's profile and preferences (with `email`, the operations that return the address) |
   | `email` | `userinfo`: `email`, `email_verified` |
   | `read` | reading what the member can read: rides, trips, routes, publications, teams, files, weather, notifications, own GPX previews |
   | `participate` | `read`, and acting as a member: joining and leaving, commenting, uploading, reporting, sending a route to one's GPS account, blocking |
   | `content` | `participate`, and acting as an organizer: creating and editing rides, routes, publications, places, and the planner, generator and GPX tools |
   | `team_admin` | `content`, and administering a team: settings, tags, ads of others, creating a team |

   A scope never gives more than the member's role: a `team_admin` token of a plain member still cannot do what a
   member cannot. The set you get is the closed set (`content` gives `read participate content`) and the token
   response says it in `scope`. What no scope opens stays refused with a 403 (list below).

   The member signs in if needed, then authorizes or refuses. The browser comes back to
   `redirect_uri` with `?code=…&state=…&iss=<the site's URL>` (RFC 9207: check it against the issuer of the
   discovery document), or, on a refusal, `?error=access_denied&state=…&iss=<the site's URL>`. **Nothing else is ever
   redirected**: an unknown `client_id`, a `redirect_uri` that is not a declared one, or an incomplete or malformed
   request is an error shown on the page, so the platform never sends a browser to an address its owner did not
   register.

   On a phone where the Pédalons app is installed, the same link opens the same consent screen
   in the app, already signed in (ledger `API-200`); nothing changes for the application, which
   gets the same redirect either way.

2. Exchange the code — once, within five minutes. The `redirect_uri` must be the one of the request, and still
   a declared one:

   ```bash
   curl https://<site>/api/oauth/token \
     -d grant_type=authorization_code \
     -d code=<code> \
     -d client_id=pdl_0123456789abcdef0123456789abcdef \
     -d redirect_uri=https://app.example.org/callback \
     -d code_verifier=<code_verifier>
   # {"access_token":"…","token_type":"Bearer","expires_in":900,"refresh_token":"…","scope":"read participate"}
   # with scope=openid: also "id_token" (the person's identity, never a bearer: the API refuses it)
   ```

3. Call the API with the access token (15 minutes), and renew it with the refresh token, which
   **rotates** — keep the one of each answer (absent from an answer: keep the one you hold). **The renewal takes
   the `client_id`** too, and it must be the one the access was given to:

   ```bash
   curl https://<site>/api/users/me -H "Authorization: Bearer $ACCESS_TOKEN"
   curl https://<site>/api/oauth/token -d grant_type=refresh_token -d refresh_token=<refresh_token> \
     -d client_id=pdl_0123456789abcdef0123456789abcdef
   ```

Errors of the token endpoint follow RFC 6749 §5.2 (`{"error":"invalid_grant",…}`, 400); a renewal without `client_id` is an `invalid_request`, one with another application's, `invalid_grant`. A renewal may send `scope`: a subset of the access's scopes is accepted (the token keeps the access's whole scope, and the response says it: **narrowing is not supported**), an unknown scope or one the access does not have is `invalid_scope`, without rotation.

**A remembered consent** (ledger `API-270`): when a member authorizes an application on the consent screen, which lists the
scopes, the screen does not come back for the same scopes. The application's return address is then reached without a
click, on the second authorization, **only if it is an `https://` address that is not the local machine** (`localhost`,
`127.0.0.0/8`, `[::1]`: an installed application always shows the screen, RFC 8252 §8.6). Asking for a scope more than
before shows the screen again, with the new one marked. Renaming the application or changing its return addresses
forgets every member's consent, and so does signing out everywhere or a password reset; withdrawing an application in
Profile > Devices and services ends its sessions and its consent. An unused consent is forgotten after 12 months.
**Your return page must send `Referrer-Policy: no-referrer` and remove `code` from the URL** (history replace) as soon as
it has read it: a code that leaks from it would be redeemable by whoever holds the link's PKCE verifier. With
`prompt=none`, a member who has already agreed gets the code or `error=consent_required` without a click; one who has
never agreed to this application, or is not signed in, gets a card naming the application and one click to return
`error=consent_required` or `error=login_required` (never an automatic redirect to a return address the member never
approved). `prompt=consent` always shows the screen.

<a id="asking-for-a-fresh-sign-in"></a>**Asking for a fresh sign-in** (ledger `API-275`, contract `23.2.0`). `prompt=login`
makes the member sign in again for this request, however recent their session; `max_age=<seconds>` (one to ten digits)
only when their sign-in is older than that, and `max_age=0` is the same as `prompt=login`. A remembered consent still
spares the consent screen afterwards; `prompt=login consent` asks for both. With `prompt=none` and a sign-in older than
`max_age`, the application gets `error=login_required`. **Check `auth_time` in the `id_token`** (ask for `openid`): the
time of the sign-in, in epoch seconds, on every `id_token` where it is known. The parameters travel through the
member's browser, who can remove them, and only `auth_time` shows it: refuse an `id_token` whose `auth_time` is absent
or older than what you asked for.

OpenID Connect (ledger `API-268`): each site publishes `https://<site>/.well-known/openid-configuration` (and the
same document at `/.well-known/oauth-authorization-server`), which names the issuer (the site's URL), the
endpoints, `authorization_response_iss_parameter_supported: true` (the `iss` of success and refusal alike) and `jwks_uri` (`GET /api/oauth/jwks`, RS256). `GET` or `POST /api/oauth/userinfo` (bearer, `openid`) gives `sub`, then by scope: `name`, `picture`, `locale`
and `zoneinfo` (`profile`), `email` and `email_verified` (`email`). The discovery document lists the seven
`scopes_supported` and `prompt_values_supported`. The access token carries no `email` and no name, whatever the
account. To end its access an application calls
`POST /api/oauth/revoke` (RFC 7009, form `token=<access or refresh token>`, always answers 200); `POST
/api/auth/logout` with `X-Refresh-Token` still works. The access token carries `sub` (the member's id), `iss`,
`aud` (`<site>/api`) and `typ: at+jwt`, so a third party can verify it (RFC 9068) **once the second deployment of
`API-268` is in production** (`docs/OPERATIONS.md` « Token form »); until then it is the previous form.

#### The scope of each operation

Every operation of the contract carries `x-oauth-scope` (ledger `API-278`), a string that says what an
**application's token** needs there:

| Value | Meaning |
|---|---|
| `read`, `profile email`… | the scopes needed, space-separated, **all of them**: the value a 403 gives in `WWW-Authenticate`. A higher step of the ladder does too (`content` includes `read`) |
| `none` | no scope is needed |
| `never` | an application's token is refused, whatever its scopes |

```yaml
/api/users/me:
  get:
    x-oauth-scope: profile email
```

Read it with `security`, which says whether the operation needs a token at all: a public read is `read` without
`security`, so it answers without a token, but refuses a token that does not hold `read`. It is a **floor**: the
member's real role still decides, and acting on someone else's object can need more (deleting another person's comment
needs `content`, not only `participate`). The session of a paired Karoo or Garmin holds no scope and is not described
here.

What an application should know:

- The tokens give **what the member's own session gives, within the granted scopes and short of the account itself**,
  on that site only (one site per host: an account, its teams and its tokens do not cross domains). An operation
  that needs a scope the token does not hold is `403 insufficient_scope` (ledger `API-270`, error code
  `INSUFFICIENT_SCOPE`, with `WWW-Authenticate: Bearer error="insufficient_scope", scope="<needed>"`, RFC 6750):
  **it is not treated as anonymous**, so an application without `read` should call the public reads *without* a
  token. A team's `role` in `TeamDetailDto` is the member's real role: cross it with your scope. By family: reading
  (rides, trips, routes, publications, pages, teams, files, notifications, calendars) `read`; joining, commenting,
  uploading, reporting, GPS sending `participate`; creating and editing content, the planner, generator and GPX
  tools and places `content`; team settings, tags, ads of others, creating a team `team_admin`; profile `profile` (+ `email`
  where the address is returned). Refused with a 403 whatever the scope (ledger `API-203`, `API-270`): changing the e-mail address, adding or removing a passkey, approving or
  denying a device or another application, removing one, signing out everywhere, linking or
  unlinking a GPS service, exporting the data, deleting the account, reading or renewing the calendar
  feed token, and in a team: its webhook, inviting someone, changing a member's role or removing a
  member, changing the team's slug or deleting the team, registering a push device (ledger `SEC-57`), and, since
  `21.0.0`, reading one's own sessions and paired devices, the biketeam migration, the data export and its
  download, and the deletion's impact. A refresh token is only ever sent to `/api/oauth/token`, never as a cookie
  (a cookie carrying an application's refresh token identifies nobody). A platform admin's token is worth a plain member's: no administration, and only their
  own role in each team. To end its own access, an application calls `POST /api/auth/logout` with
  `X-Refresh-Token`.
- The access lasts until the member removes it in Profile > Devices and services, where the
  application is listed under the name registered for it; a revoked access token is refused at once (401).
  **Deleting an application** in « My applications » (or by the platform admin) ends every access it was given,
  at once, and its pending codes.
  The access ends 90 days after the application was authorized, whatever its use: a refresh token
  does not extend it, and the member must authorize the application again.
- **Server-side and native applications only, for now**: CORS allows the site's own origins, so a
  page on another origin cannot call the API from the browser (ledger `API-202`). The consent
  screen is a page of the site, and the mobile app handles it too since ledger `API-200`.

## Features

### GPS Device Integration

Users connect Hammerhead Karoo, Garmin (via Garmin Connect) and Wahoo ELEMNT (via the Wahoo Cloud
account) from Profile > Devices and services (`/profile/devices`), by OAuth on the service's own
site (with PKCE for Garmin); "Send to Device" on a route then uploads it. A service is offered only
once its OAuth client id and secret are entered in the platform admin's domain form, and the tokens
are encrypted with `ENCRYPTION_KEY`.

The device code flow (QR code or URL) is something else: it signs in the Karoo extension and the
Garmin Connect IQ app themselves — see [karoo/](karoo/) and [garmin-app/](garmin-app/).

### Team Governance

Team admins set `joinable` and the visibility from the team form (`TeamRequest`); platform admins
set `tier` and `tierNote` from the team form or `PATCH /api/admin/teams/{id}/attributes`:

| Attribute | New team | Description |
|-----------|----------|-------------|
| `joinable` | `true` | Set by the team's admins. If `true` and the team is not private (`TEAM`), any domain user can self-join. The form shows it only when the visibility is not `TEAM`. Omitted in a request, it is left unchanged. |
| `tier` | `FREE` | The plan: `FREE` caps the team, `UNLOCKED` lifts the caps. `tierNote` records why, for platform admins only. |

`visibilityEditable`, `addMemberAllowed`, `enableRoutePlanner` and `publicContentAllowed` no longer
exist as settings (ledger `API-228`): they are always `true`. Team admins always choose the
visibility, invite members and use the route planner; every team, private included, may publish
content as public or unlisted (in a private team: readable by link only, never in a listing nor in
the sitemap; ads stay team-only). The API still returns the four fields, always `true` and
deprecated and optional since `18.0.0`, because every mobile build made before that contract fails on
a team without them; they go once those builds are gone (`API-229`).

A team created by a user is born private (`visibility` `TEAM` by default in the form) and open: the
plan's caps protect the platform, not a closed door. A non-platform-admin user can administer at
most one team per domain, and a single-team domain accepts no second team.

A team's own domain (alias) signs in through its main site (`/api/auth/central/*`, ledger `API-269`): the
alias holds no sign-in screen and no passkey of its own, and its session is valid on that alias only.
Opening one is an operation: [docs/OPERATIONS.md](docs/OPERATIONS.md#team-domains-aliases).

A `FREE` team is held to the caps of `pedalons.limits.*` (`application.properties`), read by
`PlanLimits` alone:

- **25 members**, pending invitations included, on every path in (join, add, invite, accept) —
  platform admins and the biketeam migration are exempt;
- **20 saves of a drawn route per calendar month**; a user who belongs to no `UNLOCKED` team of the
  domain gets 10 a month in the GPX tools. GPX import is never counted.

Every team that existed before the plans, and every team imported from biketeam, is `UNLOCKED`.
Omitting `tier` or `tierNote` from the `PATCH` leaves it as it is, so an older client never
downgrades a team.
