# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

See also the root [../CLAUDE.md](../CLAUDE.md) for full-stack context.

## Commands

```bash
source ../scripts/dev-env.sh       # stack credentials (postgres, MinIO) — before quarkus:dev
mvn quarkus:dev                    # Dev mode (requires the root `docker compose up -d`)
mvn test                           # All tests (uses TestContainers for PostgreSQL + MinIO)
mvn test -Dtest=RideResourceTest   # Single test class
mvn test -Dtest="RideResourceTest#testCreateRide"  # Single test method
mvn spotless:apply                 # Format code (Google Java Format)
mvn checkstyle:check               # Lint check
mvn package -DskipTests            # Build + generate contracts/openapi.yaml
```

The tests need `src/test/tiles/nantes.versatiles` from Git LFS (`git lfs pull`), the street tiles of
static-map: a track a test draws stays inside its box, around Nantes (`TestContainers`).

## Code Coverage

Coverage instrumentation is opt-in (it slows every run by ~10-15%):
`mvn test -Dcoverage=true` writes reports to `target/jacoco-report/` (csv, xml, html).

```bash
./scripts/coverage-report.sh                                  # All classes, sorted by coverage
./scripts/coverage-report.sh 'fr.pedalons.service'            # Filter by package
./scripts/coverage-report.sh 'fr.pedalons.repository' missed  # Sort by missed lines
```

## Supporting Services

| Service | Port | Purpose |
|---------|------|---------|
| imgproxy | 38080 | Image optimization/transformation (WebP, AVIF, JXL). Serves only URLs signed by `ImgProxySigner` with `IMGPROXY_KEY`/`IMGPROXY_SALT` (exported by `scripts/dev-env.sh`); 403 = the two sides hold different keys — ledger `AUD-9` |
| static-map | 18004 | Thumbnail renderer (`StaticMapClient`, published image of [glandais/static-map](https://github.com/glandais/static-map)); never handed to clients |
| osm-route-details | 18003 | Elevations of `GpxPipeline`: FAST → profile `fast`, HD → profile `full`; down → FAST keeps the file's elevations (`elevationFallback`), HD retries. An HD write also stores the surface from the same answer (`TrackSurfaceDocument` v2, projection in `RouteDetailsSurfaces`), unless `pedalons.surface.enabled` is off, in which case `elevation_pipeline` stays null (`RouteDetailsGateway`, configKey `osm-route-details`, no key) — ledger `API-150` / `OPS-58`. Since api 1.9 it is also the route generator's engine (`RouteGeneratorGateway`, same URL, headers `Ord-Namespace-Key` = `ROUTE_GENERATOR_NAMESPACE_KEY` and `Ord-Team`; team overlays deposited at night by `RouteGeneratorOverlayJob`) — ledger `API-206`, `docs/OPERATIONS.md` « The route generator » |
| MinIO | 9000 (console 9001) | S3 storage for assets |
| mailpit | 1025 (UI 8025) | SMTP sink — no mail leaves a workstation |

All of them come from the root `docker compose up -d` (see [../CLAUDE.md](../CLAUDE.md#infrastructure)).

Route computation is **not** a local service: `StadiaMapsClient` (package
`infrastructure.valhalla`, named after the protocol) calls `https://api-eu.stadiamaps.com/route/v1` (the EU-only host)
with `STADIAMAPS_API_KEY` — exported by `scripts/dev-env.sh`, empty by default in `%dev` and
`%test` (no backend test calls the router). The same key and host serve the forms' geocoder,
`GET /api/geocode/search` and `GET /api/geocode/place` (`StadiaMapsGeocodingClient`, package
`infrastructure.stadiamaps`, configKey `stadiamaps-geocoding`, `/geocoding/v2/autocomplete` then
`/geocoding/v2/place_details` for the one result picked — never for the suggestions, ledger
`API-129`). Never log the request URL or the header: the key would go with them.

## Source Layout

```
src/main/java/fr/pedalons/
├── api/              # REST resources (thin controllers)
├── common/           # Utilities (TsidUtils, exceptions)
├── dto/              # Request/response DTOs by domain
├── domain/           # JPA entities organized by subdomain
│   └── common/       # BaseEntity, TeamEntity, Publication
├── enums/            # Shared enums (Status, TeamRole, Visibility, AssetType)
├── infrastructure/   # Cross-cutting (security, cache, routing client `valhalla/`, geocoder `stadiamaps/`, imgproxy)
├── repository/       # Panache repositories
└── service/          # Business logic
```

## Architecture Layers

**Resource → Service → Repository**, each layer has a specific role:

- **Resources** (`api/`): Thin REST controllers. OpenAPI annotations only. No business logic. `@RolesAllowed("user")` for auth.
- **Services** (`service/`): `@ApplicationScoped`. `@Transactional` on write methods. `@CheckAccess` for authorization. Extends `TeamEntityService<Entity, Repository, Dto>` for standard CRUD.
- **Repositories** (`repository/`): Extends `TeamEntityRepository<T, Q>`. Query builder pattern via `PedalonsQuery` with `AndClause`/`OrClause`/`SimpleClause`. All queries filter by `domainId` automatically.

## Entity Hierarchy

```
BaseEntity (TSID id, timestamps, version — no soft delete)
└── TeamEntity (slug, visibility, status, team reference, deleted)
    ├── Publication (single-table inheritance)
    │   ├── Ride
    │   ├── Post
    │   └── Trip
    ├── TripStage
    ├── TeamPage
    ├── Route
    └── Ad
```

`Team`, `User`, and `Domain` each carry their own `deleted` field. Every other
`BaseEntity` subclass (Comment, Place, Asset, UserTeam, RideGroup, RideParticipation,
TripParticipation, RideTemplate, RideTemplateGroup, GpxTrack, GpxWaypoint, CalendarToken)
and the standalone `Passkey` / `GpsServiceConnection` use hard delete.

## Key Patterns

- **Slugs**: Unique per team, auto-generated from title → see `SlugService.generateSlug()`
- **TSID conversion**: `TsidUtils.toString()` / `TsidUtils.toLong()` in `common/`
- **IDs**: `@Id @Tsid private Long id;` with `fr.pedalons.infrastructure.hibernate.Tsid` (one TSID factory per JVM, see `TsidGenerator`). Native inserts take `TSID.Factory.getTsid().toLong()`.
- **JSONB columns**: `@JdbcTypeCode(SqlTypes.JSON)` + `columnDefinition = "jsonb"`; a `JsonNode` field also takes `@Mutability(JsonNodeMutabilityPlan.class)`. Serialized by `JsonbMapper` (never the REST ObjectMapper), which fails on unknown properties — a stored record takes `@JsonIgnoreProperties(ignoreUnknown = true)` so a release reads what the next one writes — except the frozen `ClimbData`/`ClimbPartData`, where a renamed field must fail (`ClimbDataTest`). Native SQL writing a JSONB column serializes with `JsonbMapper.INSTANCE.toString(...)`.
- **Third-party JSON**: read with `@Inject @ExternalJson ObjectMapper` (or `ExternalJsonMapper.TREES` in a static parser), never the REST mapper — that one refuses a `null` on a primitive and trailing content (Jackson 3), which a third party may send.
- **Assets**: Upload via `assetsApi.uploadAsset()`, type assigned by field placement in `AssetsDto` → see `AssetService.updateAssets()`

## Security & Authorization

- **JWT**: `JwtService` generates tokens with claims: userId, domainId, groups, `sub` = the member's id, `iss` = the domain's URL, `aud`, `client_id`, `sid`, header `typ: at+jwt`, `kid` (no e-mail, no name). 15 min expiry, 30-day refresh tokens. One form only, issued and accepted (`AccessTokenPrincipalFactory`); the previous form (`iss: pedalons`) and its setting are gone (ledger `API-273`). Keys come from `JwtKeys` (`accepted/` for a rotation): `docs/OPERATIONS.md` « Token form (API-268, API-273) ».
- **`@CheckAccess(entityType=..., action=...)`**: Method-level interceptor on services. `CheckAccessInterceptor` extracts parameters (teamSlug, entitySlug) and delegates to `SecurityVerifier`.
- **Request context**: `PedalonsQueryContext` (RequestScoped) holds current user/domain. `DomainResolver` resolves domain from `X-Forwarded-Host` → `Host` header. It also remembers the caller's role per team for the request (`teamRoles` / `teamRole`): read the caller's role there, never through `UserTeamRepository`, and call `invalidateTeamRoles()` after any write to a membership or a team's `deleted` (ledger `API-177`).
- **Other annotations**: `@Public` (no login required), `@Admin`, `@Logged`. Every service method a
  resource calls must carry one of `@Admin` / `@CheckAccess` / `@Logged` / `@Public` —
  `ArchitectureTest` fails otherwise. `@Public` has no interceptor: it is the explicit statement that
  the method needs no login, so put it only where that is true.
- **Name-bound filters** (`@TileTokenAuth` → `TileTokenFilter`, `@BiketeamM2M` → `BiketeamM2MFilter`):
  the token or shared secret authenticates only the methods carrying the annotation, nothing else.
- **Applications and devices** (a session with `AuthSession.deviceClient`: OAuth, Karoo, Garmin; read on the session through `CallerSession`, never from the presence of `sid`, which every token now carries) are refused on
  `@MemberSessionOnly` methods and never get the platform admin bypass: ask
  `PedalonsQueryContext.isPlatformAdmin()` about the caller, never `User.isPlatformAdmin()` (ledger `API-203`).
- **OAuth applications** (ledger `API-201`): resolve a `client_id` only through `OAuthClientRepository`, match a `redirect_uri` only through `OAuthRedirectUris`, delete a client only through `OAuthClientDeletion` (client row, then sessions, then codes); any write that cites a client locks it `FOR SHARE` first (`findByClientIdForShare`), client before code or session. Never redirect to a `redirect_uri` that is not registered, never name an application's owner outside the owner's own and the platform admin's lists.
- **Team domains (aliases) sign in on the main site** (ledger `API-269`): every endpoint that signs in, signs up, mails an authentication link or runs a passkey ceremony carries `@MainSiteOnly` (`MainSiteOnlyTest` checks it by reflection), and so do the member acts that would give an alias session a hold beyond its alias (address change, OAuth consent, device pairing approval). A session opened on an alias refreshes there only and its access tokens are worth nothing elsewhere (`auth_sessions.alias_id`, `LiveSession.aliasId`, read by `CallerSession`); platform rights never apply on an alias. The binding cookie is `__Host-` prefixed (a neighbouring subdomain cannot plant one): never read it under another name. Never build a redirect `Location` from a relative URI or an unvalidated value.
- **Forging a token in a test**: `TestTokens` (`src/test/java/fr/pedalons/util`) signs the previous form, the target form, an `id_token`, an expired one or one with a foreign `iss`; never rebuild the claims by hand.
- The full model (roles, access checkers, permission matrix) is in [SECURITY.md](SECURITY.md).

## Query Builder

`PedalonsQuery` automatically applies:
- Domain filtering (multi-tenancy)
- Visibility rules (`Visibility`): PUBLIC (anyone, listed), PUBLIC_UNLISTED (anyone with the URL, never
  in a cross-team listing), TEAM (team members)
- Status filtering: PUBLISHED, DRAFT, CANCELLED
- Role-based access per user's team membership

Repository methods follow: `findByTeamAndSlug(domainId, teamId, userId, slug)`, `findByTeamAndId(...)`.

## JPQL/HQL

- Use `IS NOT NULL` / `IS NULL` — never `<> null` or `= null` (always evaluates to UNKNOWN/FALSE due to SQL null semantics)
- Example: after a left join, check `ut IS NOT NULL` to verify the join produced a match

## OpenAPI

- Empty schemas = missing `@Schema(implementation = ...)` in `@APIResponse`
- See `RideResource.java` for a complete annotation example
- **`pedalons.api.version`** (application.properties) is the single source of truth for the contract
  version: it feeds `info.version` in `contracts/openapi.yaml` and `GET /api/version` (which also
  reports the git commit, injected at build time into `git.properties` by git-commit-id-maven-plugin).
  Bump it with every contract change — see the `contract-first-api` skill for the semver rules.
- **`x-oauth-scope`** on every operation is written at build by `OAuthScopeOpenApiFilter` from the scope annotations
  (`@RequiresScope`, `@NoScopeRequired`, `@MemberSessionOnly`, `@Admin`), never by hand. `OpenApiScopeContractTest` reads the
  **committed** contract: a new or reclassified endpoint fails it until the contract is regenerated (ledger `API-278`).

## Error Handling

Custom exception hierarchy mapped to HTTP responses by `GlobalExceptionMapper`:
- `PedalonsException` (abstract) → `BusinessException`, `ConflictException`, `BadRequestException`
- Each uses `ErrorCode` enum for client-facing error codes
- Constraint violations → field-level validation errors

## Database

- **Flyway migrations**: `src/main/resources/db/migration/V{number}__{description}.sql`
- **Tests use `drop-and-create`** (no Flyway), production uses `validate` — except `EnumCheckConstraintsTest`, which
  migrates an empty PostGIS with `db/migration` and fails when an enum stored as text has a value its CHECK lacks:
  a new enum value needs a migration widening the constraint (ledger `API-72`)
- **PostGIS**: Hibernate Spatial for geographic data
- **Naming**: CamelCaseToUnderscores (JPA → SQL)

## Test Infrastructure

**Base class**: `AbstractResourceTest`
- Injects `TestDataService`, `TestDataCleaner`, `JwtService`
- Pre-configured test users: user1–user5 (standard emails)
- `setUp()` calls `dataCleaner.cleanAll()` first
- `getAccessToken()` generates JWT for test requests
- TestContainers: PostgreSQL + MinIO + imgproxy + static-map, started together while Quarkus builds (`TestContainers`)

**osm-route-details**: no test reaches the service. `FakeRouteDetailsGateway` serves
`FakeRouteDetailsClient`: flat 100 m in `fast`, 200 m in `full`, with static switches (`segmentsOf`, `failFast`,
`failFull`, `partial`, `fallbackAfterError`, `terrain`, `apiVersion`, `noEdges`, `edgesOf`) that `reset()` clears.
Edges (api 1.7, ledger `API-198`): route `full` calls only, gated by the capabilities (≥ 1.7 with `data.edges`) in the
gateway, previews and the planner never; the fake answers 1.7 with synthetic edges, `lastOptions` records what was asked.
The generator (api 1.9, ledger `API-206`) has its own `@Mock`, `FakeRouteGeneratorGateway`: it overrides only the
`exchange` seam and runs an engine in memory (overlays per key and team, `GENERATE_PROBLEMS`/`DEPOSIT_PROBLEMS` queues,
`CALLS`, `DEPOSITS`, `apiVersion`, `generatorEnabled`, `tamper`), so JSON, RFC 9457 problems and NDJSON framing run as
in production; static switches again, cleared by `reset()`.

**Critical rules**:
- Never `@Transactional` on test methods that use RestAssured (HTTP can't see uncommitted data)
- Always `persistAndFlush()` when ID needed immediately
- Always call `domainResolver.setDomainForTest(domain)` in setUp
- Entity updates in `TestDataService` must be in a `@Transactional` method
- Backend tests run locally, except on the Mac mini, where they run on optiplex (root `CLAUDE.md`, « Where Tests Run »)

## Adding a New Entity (Checklist)

1. Entity in `domain/` extending `TeamEntity` or `BaseEntity`
2. Repository in `repository/` extending `TeamEntityRepository`
3. DTOs in `dto/{domain}/` (request + response)
4. Service in `service/` extending `TeamEntityService`, add `@CheckAccess`
5. Resource in `api/` with OpenAPI annotations (`@Tag`, `@Operation`, `@APIResponses` with `@Schema(implementation=...)`)
6. Flyway migration in `db/migration/`
7. Run `mvn package -DskipTests` → regenerate frontend client with `pnpm generate-api`
