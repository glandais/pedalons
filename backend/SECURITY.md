# Security Architecture - Pedalons Platform

This document describes the security architecture of the Pedalons backend, including authentication, authorization, and data access control mechanisms.

## Table of Contents

1. [Overview](#overview)
2. [Authentication Layer](#authentication-layer)
3. [Authorization Layer](#authorization-layer)
4. [Data Access Control](#data-access-control)
5. [Permission Matrix](#permission-matrix)
6. [Security Patterns](#security-patterns)
7. [Request Filters](#request-filters)
8. [Moderation](#moderation)
9. [Developer Guidelines](#developer-guidelines)

---

## Overview

Pedalons implements a **defense-in-depth** security model with three layers:

```
┌─────────────────────────────────────────────────────────────┐
│                    HTTP Request                              │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  Layer 1: Authentication (Database Auth + JWT)              │
│  - JWT token validation                                      │
│  - @RolesAllowed / @PermitAll annotations                   │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  Layer 2: Authorization (@CheckAccess + AccessChecker)      │
│  - Entity-level permission checks                           │
│  - Role-based access control (MEMBER/ORGANIZER/ADMIN)       │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  Layer 3: Data Filtering (SQL/JPQL)                         │
│  - Visibility-based query filtering                         │
│  - Soft-delete enforcement                                  │
│  - Feature flag checks                                      │
└─────────────────────────────────────────────────────────────┘
```

---

## Authentication Layer

### Database Authentication with JWT

Authentication is handled directly by the backend using database-stored credentials. Supported authentication methods:
- **Password** - Email + password (bcrypt), with an emailed reset link
- **OTP** - Passwordless email-based one-time password login
- **Passkeys/WebAuthn** - Biometric and hardware key authentication; the device must have verified the person (`userVerification: required`, enforced on registration and sign-in, ledger `SEC-60`)

The backend issues and validates JWT tokens on every request (ledger `API-268`).

**Token forms.** The access token is an RS256 JWT with a `kid` header (RFC 7638 thumbprint of the signing key).
One form only is issued and accepted (RFC 9068: header `typ: at+jwt`, `iss` = the domain's URL, `sub` = the
member's id, `aud` = `<iss>/api`, `client_id`, `sid`, plus `userId`, `domainId`, `groups`; neither the e-mail nor
the name). The previous form (`iss: pedalons`, `sub` = e-mail) and the setting `pedalons.auth.jwt.oidc-form`
that chose between them were removed by ledger `API-273`: such a token is a 401. An `id_token` (`typ: JWT`,
`aud` = a `client_id`, no `userId`) is refused (401) too: it never opens the API.

**Resource indicator (`API-305`).** An application may name a resource (RFC 8707, `resource`) among the ones the
setting `pedalons.oauth.resources` lists (empty by default, exact string comparison, one value at most). The access
token's `aud` is then `[<iss>/api, resource]`; without a resource it stays the single string. The API requires its
own audience among **at most two distinct values** and ignores the second (only this backend signs); an `aud`
without the API's, with another domain's, with three values or the API twice is a 401. The resource is kept on the
code and on the session, so a refresh cannot change it, and a resource withdrawn from the setting is no longer
served (`invalid_target`). A wrong resource at the exchange burns the code first.

**Key Components:**
- `AccessTokenPrincipalFactory` / `AccessTokenVerifier` - Replace SmallRye's issuer check: signature against every
  known key (`JwtKeys`: the signing pair plus `accepted/*.pem`, by `kid`), then the
  form (`typ`, `iss`, `aud`, `sid`, `userId`, `domainId`). A failure is a 401, never an exception
- `SecurityIdentity` - Quarkus security context injected from JWT
- `JsonWebToken` - Contains user claims (email, roles)
- `CallerSession` - The caller's `AuthSession`, read once per request by primary key from the token's `sid`
- `PedalonsQueryContext` - Resolves JWT to User entity

### REST Endpoint Annotations

| Annotation | Level | Usage |
|------------|-------|-------|
| `@RolesAllowed("user")` | REST | Quarkus JWT check, requires authenticated user |
| `@PermitAll` | REST | No authentication required |
| `@Admin` | REST/Service | Checks `user.platformRole == PLATFORM_ADMIN` |
| `@Logged` | Service | Checks authenticated user exists in `PedalonsQueryContext` |
| `@Public` | Service | No interceptor: the explicit statement that the method needs no login |
| `@TileTokenAuth` | REST | Name binding: only these methods accept a `?t=` tile token (see [Request Filters](#request-filters)) |
| `@BiketeamM2M` | REST | Name binding: biketeam's shared secret, migration endpoints only |
| `@MemberSessionOnly` | REST | Name binding: refuses (403) an OAuth application's or a paired device's token (see [Applications and devices](#applications-and-devices-api-203)) |

Every service method a resource calls must carry one of `@Admin` / `@CheckAccess` / `@Logged` /
`@Public` — `ArchitectureTest` fails otherwise.

Admin endpoints combine `@RolesAllowed("user")` at class level with `@Admin` at method level:

```java
@Path("/api/admin/domains")
@RolesAllowed("user")  // Ensures authenticated user at Quarkus level
public class AdminDomainResource {

    @POST
    @Admin  // Checks user.platformRole == PLATFORM_ADMIN
    public Response createDomain(...) { }
}
```

**Example (public + user endpoints):**
```java
@Path("/api/teams/{teamSlug}/rides")
public class RideResource {

    @POST
    @RolesAllowed("user")  // Must be authenticated
    public Response createRide(...) { }

    @GET
    @Path("/{rideSlug}")
    @PermitAll  // Public access (authorization checked in service)
    public Response getRide(...) { }
}
```

### User Resolution Flow

```
JWT Token → SecurityIdentity → userId claim + domainId → User entity
```

The token's `iss` must be the one of the domain that resolved the request (its `base_url`, the parent's for an alias),
or the previous release's `pedalons`: a token of another domain, or whose `iss` differs, makes the caller anonymous.
A token that carries `sid` is also checked against its session at every request (`CallerSession`): a revoked,
expired or missing session is a 401, so a sign-out takes effect at once instead of after 15 minutes.
An open change stream (`GET /api/me/changes`) is one long request: `ChangeHub` reads the sessions of its streams again
every 10 s and closes those whose session has ended, never those of the person's other sessions (`API-274`).

The `PedalonsQueryContext` (request-scoped) handles this resolution lazily on first access. Note that email alone is not unique — the same email can exist on different domains, so user lookup always includes the domain.

Two additional resolution paths exist:
- **JWT domainId claim**: For clients (e.g. Garmin devices) that embed `domainId` in their JWT when HTTP headers don't resolve a domain
- **Cookie fallback**: Browser direct requests (file downloads, images) resolved via the session cookie (`__Host-refresh_token` when `pedalons.auth.cookie.secure`, plain `refresh_token` otherwise; read through `RefreshTokenCookieFactory`, the one reading rule, `SEC-61`)

### Applications and devices (API-203, API-270)

An external application (OAuth, `API-199`) and a paired Karoo or Garmin hold a token whose session
has a `deviceClient` (`AuthSession.deviceClient`); the site's and the app's sessions have none. Since `API-268`
every token carries `sid`, so delegation is **read on the session**, never from the presence of `sid`, and it is
**closed by default**: a session that cannot be found counts as delegated. A delegated token is checked by two
mechanisms, and **every HTTP method of the API carries exactly one classification** (`ArchitectureTest`), on the
**method**, never on the class:

- **`@MemberSessionOnly`** answers 403 to any delegated token (application or device): e-mail change, passkeys
  (register, list, remove), pairing (approve, deny, list), OAuth consent (reading the request, `GET /api/oauth/authorize`,
  and taking its re-authentication ticket, `POST /api/oauth/reauthentication`, included), declaring, listing, renaming or deleting an OAuth application (`API-201`), the authorized-applications list
  and its revocation, sign-out everywhere, removing a device, linking or unlinking a GPS service and its auto-sync,
  data export (request, read, download), account deletion and its impact, calendar feed token, the team's webhook,
  a member's role change or removal, a team invitation, team deletion and slug change, the biketeam migration, push
  devices (`SEC-57`). Annotate any new endpoint that decides who holds the account, opens or closes another access,
  or hands out an access that outlives the application's revocation.
- **`DelegatedScopeFilter`** (`API-270`), for the tokens of a session `oauth:` only (a Karoo, a Garmin, the site and
  the app have all scopes): the method's `@RequiresScope` must be in the session's scope, else
  `403 INSUFFICIENT_SCOPE` with `WWW-Authenticate: Bearer error="insufficient_scope"`. **Closed by default**: a
  method with neither `@RequiresScope`, `@NoScopeRequired`, `@MemberSessionOnly` nor `@Admin` is refused to an
  application (and `ArchitectureTest` fails the build). `@NoScopeRequired` is for `@PermitAll` methods that read
  nothing about the caller. The scope lives on the session (`auth_sessions.scope`, null = every scope for a session
  opened before the lot), is the closed set of the ladder (`read` < `participate` < `content` < `team_admin`), and
  **never narrows on renewal**. A cookie carrying an application's refresh token resolves nobody
  (`PedalonsQueryContext`): otherwise a token with `openid` alone would read every `@PermitAll` method.
- **Mixed cases** are classified at their floor, and the extra is read where the owner is known: the comment and ad
  access checkers (`CommentAccessChecker`, `AdAccessChecker`) ask `CallerSession` for `content` or `team_admin` when
  acting on another's object. The `permissions` block of the DTOs follows the scope, so the clients do not offer what
  would be refused.
- **No platform admin bypass**: `PedalonsQueryContext.isPlatformAdmin()` is false, so `@Admin` refuses
  and the caller keeps their real role in each team. **`@Admin` is read on the method only**
  (`AdminInterceptor`): on a class it protects nothing. Ask the context, never `User.isPlatformAdmin()`,
  about the caller (`ArchitectureTest`). The cookie fallback and the tile token follow the same rule.
- **It renews only where it was born**: `/api/auth/refresh` refuses every delegated session, since it
  would answer with the site's token, without `sid`.
- The access token of an `oauth:` session is always of the OIDC form and carries neither `email` nor a name.

**Remembered consent** (`oauth_consents`, one row per member and application, scopes as accepted on a screen that
listed them). It makes the consent screen not come back, and lets the site issue a code **without a click**. The
guarantees, all rechecked by the server on `POST /api/oauth/authorize`: the return address is `HTTPS` and **not the
local machine** (RFC 8252 §8.6; `localhost`, `127.0.0.0/8`, `[::1]`, private schemes always show the screen), the
consent covers the request, the request carries `scope` (as every approval must, else `OAUTH_SCOPE_INVALID`), the call is the site's or the app's own bearer (never a
cookie alone). The row is deleted on any withdrawal by the member (single application, sign out everywhere, password
reset, account deletion), and on any renaming or change of return addresses of the application; unused for 365 days
without a live session it is swept at night. Accepted: a rename between the display of the screen and the click
(seconds); the code of an issuance without a click leaking through the application's return page is redeemable by
whoever holds the PKCE verifier, **the author of a link included** (clients are public: PKCE does not protect against
the link's author, the guarantee is the registered `HTTPS` address), advised against in the README; during a rolling
deployment a code issued by the new version and redeemed by the previous one opens a session without a scope (every
scope), one minute, and the previous version does not delete consents. `prompt=none` never redirects automatically to
the return address of an application the member never approved (`OFFER_RETURN`: a card and a click), otherwise the
platform's domain would be an open redirector (RFC 9700 §4.11.2). The team dashboard (`read`) shows an admin's masked
webhook summary, which `GET …/webhook` (never delegated) does not give: masked, read-only, accepted. A consent given on
the screen of a loopback, private-scheme or local `https` address, which says it is asked again every time, is kept
apart (`oauth_consents.silent_scopes` holds what an `HTTPS` screen was told): it never lets a code out without a
screen, not even for the `HTTPS` address of the same application.

**Signing in again** (`prompt=login`, `max_age`, `API-275`). The time a person signed in is stored
(`auth_sessions.auth_time`, set by `AuthService.createAuthResult` except for a team domain's session, never by a
renewal; a null on a session of the site or the app reads as `created_at`, on any other it is unknown:
`LiveSession.signInTime()`), carried by the code, then by the application's session and the `auth_time` of the
`id_token`. One rule (`OAuthService.signedInForTheRequest`), applied by `GET` **and** `POST /api/oauth/authorize`,
`remembered` included, before anything is written: `prompt=login` needs a ticket of this request and a sign-in
strictly after it; `max_age=N` a sign-in N seconds old at most, or that; an unknown time satisfies neither. Refused
with the **error** `OAUTH_REAUTHENTICATION_REQUIRED`, never a new decision (an installed app takes an unknown
decision for `ASK`); with `prompt=none`, `login_required`. The ticket (`OAuthReauthenticationTickets`,
`POST /api/oauth/reauthentication`, open without a session, member-only, main site only) is a JWT of its own `typ`
(`oauth-reauth+jwt`) and audience, 15 minutes, bound to the request's parameters and the domain; it is not a bearer,
names nobody and is never logged. **Accepted**: a person who removes `prompt=login` or `max_age` from the address
cannot be detected (no signed requests), so an application checks `auth_time`; a ticket prepared by someone else and
followed by a genuine sign-in on the same machine passes, and `auth_time` still tells the truth; signing in again
does not revoke the earlier session.

**Meters (SEC-62).** The device flow accepts any `clientId` not prefixed `oauth:`, so a session it opens (a Karoo,
a Garmin, or anything saying so) holds no scope: `DelegatedScopeFilter` keeps it to the resources of
`fr.pedalons.api.device` (`/api/device/**`) and to the `@NoScopeRequired` operations (its own logout), and answers
403 `FORBIDDEN` elsewhere — never a 401, which a meter takes for « pair again ». Neither app ever called anything
else. A new operation a meter needs goes into that package, not into an exception of the filter.

### Linking a GPS service (SEC-47)

The OAuth `state` is known to whoever starts a connection, so it does not prove who comes back from the
provider. Each origin has its own proof, and neither completes the other's:

- **Site** (`origin=WEB`): the `gps_oauth` cookie set by `GET /api/gps/connect/{service}`, required by the
  callback.
- **App** (`origin=APP`): the callback stores nothing and reopens the app, which calls
  `POST /api/gps/complete/{service}` with the session of the account that started.

---

## Authorization Layer

### Components

#### 1. @CheckAccess Annotation

Declarative annotation for method-level authorization:

```java
@CheckAccess(entityType = EntityType.RIDE, action = ActionType.CREATE)
public RideDto createRide(RideRequest request) { }
```

**Location:** `fr.pedalons.service.security.annotation.CheckAccess`

#### 2. CheckAccessInterceptor

Jakarta EE interceptor that enforces `@CheckAccess` annotations:

```java
@CheckAccess
@Interceptor
@Priority(Interceptor.Priority.APPLICATION)
public class CheckAccessInterceptor {
    @Inject PedalonsQueryContext context;
    @Inject SecurityVerifier securityVerifier;

    @AroundInvoke
    public Object check(InvocationContext ctx) throws Exception {
        CheckAccess ann = ctx.getMethod().getAnnotation(CheckAccess.class);
        if (ann != null) {
            Object[] parameters = ctx.getParameters();
            securityVerifier.verifyAccess(
                ann.entityType(),
                ann.action(),
                parameters == null ? List.of() : Arrays.asList(parameters)
            );
        }
        return ctx.proceed();
    }
}
```

**Location:** `fr.pedalons.service.security.interceptor.CheckAccessInterceptor`

#### 3. SecurityVerifier

Routes access checks to entity-specific AccessChecker implementations:

```java
@ApplicationScoped
public class SecurityVerifier {
    Map<EntityType, AccessChecker> accessCheckerMap;

    public void verifyAccess(EntityType entityType, ActionType action, List<Object> params) {
        if (!hasAccess(entityType, action, params)) {
            throw new ForbiddenException();
        }
    }

    protected boolean hasAccess(EntityType entityType, ActionType action, List<Object> params) {
        AccessChecker accessChecker = getAccessChecker(entityType);
        return accessChecker.hasRights(action, params);
    }
}
```

**Location:** `fr.pedalons.service.security.SecurityVerifier`

#### 4. PedalonsQueryContext

Request-scoped bean that resolves security context from JWT and builds `Context` objects:

```java
@RequestScoped
public class PedalonsQueryContext {
    // Resolved from JWT email claim (lazily initialized)
    @Nullable User user;

    // Build Context from method parameters (params[0] = teamSlug)
    public Context getContext(List<Object> params) {
        String teamSlug = getParam(params, 0);
        return getContext(teamSlug);
    }

    // Build Context from team slug
    public Context getContext(@Nullable String teamSlug) {
        Team team = teamSlug != null ? teamService.getTeam(teamSlug) : null;
        return getContext(team);
    }

    // Build full Context with user and teamRole
    public Context getContext(@Nullable Team team) {
        User user = getUserNullable();
        TeamRole teamRole = null;
        if (user != null && team != null) {
            teamRole = userTeamRepository
                .findByUserAndTeam(user.getId(), team.getId())
                .map(UserTeam::getRole)
                .orElse(null);
        }
        return new Context(team, user, teamRole);
    }
}
```

**Location:** `fr.pedalons.service.security.PedalonsQueryContext`

#### 5. Context Record

Immutable value object that packages security context:

```java
public record Context(@Nullable Team team, @Nullable User user, @Nullable TeamRole teamRole) {}
```

**Location:** `fr.pedalons.service.security.Context`

Created by `PedalonsQueryContext.getContext()` and used by AccessCheckers to make authorization decisions.

### AccessChecker Interface

Each entity type has a dedicated AccessChecker implementation:

```java
public interface AccessChecker {
    EntityType getType();

    boolean hasRights(ActionType action, List<Object> params);
}
```

**Location:** `fr.pedalons.service.security.AccessChecker`

AccessCheckers resolve their own security context by injecting `PedalonsQueryContext` and calling `getContext(params)`.

### AccessChecker Implementations

| Entity Type | AccessChecker | Location |
|-------------|---------------|----------|
| TEAM | TeamAccessChecker | `service/team/` |
| USER_TEAM | UserTeamAccessChecker | `service/team/` |
| RIDE | RideAccessChecker | `service/ride/` |
| POST | PostAccessChecker | `service/post/` |
| TRIP | TripAccessChecker | `service/trip/` |
| TRIP_STAGE | TripStageAccessChecker | `service/trip/` |
| ROUTE | RouteAccessChecker | `service/route/` |
| AD | AdAccessChecker | `service/ad/` |
| TEAM_PAGE | TeamPageAccessChecker | `service/page/` |
| ASSET | AssetAccessChecker | `service/asset/` |
| COMMENT | CommentAccessChecker | `service/comment/` |
| PLACE | PlaceAccessChecker | `service/place/` |
| RIDE_TEMPLATE | RideTemplateAccessChecker | `service/ridetemplate/` |
| CALENDAR | CalendarAccessChecker | `service/calendar/` |
| PUBLICATION | AllPublicationAccessChecker | `service/common/` |

### Action Types

```java
public enum ActionType {
    LIST,           // List entities (paginated)
    LIST_ALL_TEAMS, // List across all teams
    CREATE,         // Create new entity
    READ,           // Read single entity
    UPDATE,         // Modify entity
    DELETE,         // Soft-delete entity
    JOIN,           // Join participation (rides, trips)
    LEAVE           // Leave participation
}
```

### Team Roles

```java
public enum TeamRole {
    MEMBER,     // Basic team member
    ORGANIZER,  // Can create/edit content
    ADMIN       // Full team management
}
```

Role hierarchy: `ADMIN > ORGANIZER > MEMBER`

```java
// TeamRole methods (generated by Lombok @Getter)
teamRole.isMember()    // true for all roles
teamRole.isOrganizer() // true for ORGANIZER and ADMIN
teamRole.isAdmin()     // true for ADMIN only
```

---

## Data Access Control

### TeamEntityRepository

The `TeamEntityRepository` interface implements SQL-level security filtering for all team entities (Rides, Posts, Trips, Routes, Ads, TeamPages).

**Location:** `fr.pedalons.repository.common.TeamEntityRepository`

### Visibility Model

```java
public enum Visibility {
    TEAM,            // Team members only
    PUBLIC_UNLISTED, // Anyone with the URL, never in a cross-team listing
    PUBLIC           // Anyone can see, listed
}
```

Visibility is enforced at both entity and team level. For public access, neither the team nor the
entity may be `TEAM`; what `PUBLIC_UNLISTED` allows depends on the request
(`TeamEntityRepository.getPublicEntity`):

- **Direct read** (by slug): team and entity may each be `PUBLIC` or `PUBLIC_UNLISTED`.
- **Team-scoped listing** (the visitor is on that team's page): the team may be `PUBLIC_UNLISTED`,
  but the entity must be `PUBLIC` — unlisted entities stay out of lists.
- **Cross-team listing**: both must be `PUBLIC` — unlisted teams stay out of directories.

### Member names (API-144)

The names of a team's members never reach a caller who is not a member of that team (anonymous
visitors, people of no team, members of another team). "May see names" is `member || platformAdmin`,
the comments' rule. A non-member gets the **count only**: no name, avatar or user id. Concretely
`RideDto.topParticipants`, `RideGroupDto.participants` and `leader`, `TripDto.participants` come
back empty or null, `PostDto.createdBy` and `RouteDetailDto.createdBy` are null, and
`GET …/rides/{slug}/participants` and `GET …/trips/{slug}/participants` answer 401 (anonymous) or
403 (logged in, not a member), like comments. Membership is resolved once per page by
`MemberNamesVisibility` (one `findMemberTeamIds` query, none for anonymous or platform admins),
never per row. This supersedes "author-signed posts name the author to every reader" (API-6) and
"participants readable by whoever may read the ride" (API-12). Kept on purpose:
`InvitationPreviewDto.inviterName`. The preview of a team's invitation link (`InviteLinkPreviewDto`,
ledger `API-340`) names nobody: the team's name only, and its slug to a member.

### Nobody joins a team without a click of their own (SEC-43)

A membership starts from the person: joining an open team (`POST …/members/join`), accepting an
invitation, joining by the team's invitation link (`POST /api/invitations/link/join`, ledger
`API-340`), or asking to join, then accepted by an administrator (`API-341`: the request is that click). A team admin invites (`POST …/invitations`, bounded by the free plan's member cap only, ledger `API-228`) and cannot add
anyone directly: `POST /api/teams/{slug}/members` answers 403 `FORBIDDEN` to everyone but a
platform admin, for the platform's own tooling (screenshot seed, e2e, Patrol) and support.

The invitation link is a bearer secret: one per team, Member role only, 90 days at most, replaced or
revoked at will, managed by those who manage invitations and closed to applications and devices. It
is stored in the clear so that it can be copied again, and goes into no log, export or error; on the
site it travels in `?token=`, which the access logs redact. Opening it reads the team's name and
writes nothing, so a preview robot joins nobody; joining is a signed-in `POST`. Unknown, expired,
revoked, replaced, another domain's and a deleted team's link answer the same
`400 TEAM_INVITE_INVALID`, and past 20 of those in 15 minutes an address gets 429 instead
(`InviteLinkGuard`); a usable link is never refused for that. The team's member cap applies, whoever made the link. A removed member may come
back with a link still live: replace it after removing someone.

### Requests to join a team (API-341)

A visible team that is not `joinable` takes requests. What must hold:

- **A private (`TEAM`) team is not revealed**: asking or withdrawing from outside answers, word for word, as an
  unknown slug does.
- **Exception to the member-names rule**: the name, picture and message of someone who is not a member are read by the
  team's `ADMIN` members and platform admins only (`USER_TEAM/CREATE`, never `LIST`, which organizers hold). The
  answer never says who decided.
- **All five endpoints are `@MemberSessionOnly`**; an application or a device also gets no `joinRequest` on the team,
  no `JOIN_REQUESTED` notification and no report of a request, so no MCP tool reaches these names.
- **A report of a request** (`content_reports.admin_only`) is filed, listed, counted, decided and notified for
  administrators only; organizers get the usual 404. It keeps its own copy of the name and message. See
  [docs/OPERATIONS.md](../docs/OPERATIONS.md#rolling-updates-and-rollback) for the previous release, which ignores
  the column.
- The message goes into no notification, log or webhook; the publication filter applies to it. Ten requests a person
  a day, one pending per person and team (team row lock, then the person's advisory lock), 30 days after a refusal.

### Internal messaging (MSG-1, MSG-2)

Design and decisions: [docs/plans/2026-12-26-messagerie.md](../docs/plans/2026-12-26-messagerie.md). What must hold:

- **`ConversationAccess` alone says who reads and who writes**, at every request, and alone makes the
  `ReadableConversation` that `MessageRepository` asks for. A ride's discussion is the team's; a group's channel is
  read by the people registered in it, its captain and the team's organizers. **No bypass for platform admins.**
- **404 to who may not read, 403 to who reads without writing**, a team without messaging or a suspended domain
  included. `GET …/rides/{ride}/conversations` tells a member that a group's channel is not theirs, never that it
  holds anything.
- **Every endpoint of `api.messaging` is `@MemberSessionOnly`**: no application, device or MCP client. The comments
  API answers from the ride's discussion (`RideCommentMessages`) for the clients that only know comments, and never
  from a group's channel.
- **Texts are encrypted** (AES-256-GCM, `MESSAGES_ENCRYPTION_KEY`), bound to their conversation and message; the quote
  of a report the same way. They go into no log, push, webhook, e-mail, change event or server-rendered page: the
  `message` event of `/api/me/changes` holds a conversation id and a number, sent to its readers only.
- **A report joins the message and up to five before it**, as the reporter saw them: what they did not see (deleted,
  hidden, blocked) comes without its text. It is the only way a moderator who is not in a conversation reads any of it.
- 20 messages a minute per person, 5,000 characters, 15 minutes to correct one.
- Guarded by `MessagingAccessMatrixTest`, which fails when a method of the service is missing from it.

### After the ride (API-347)

A short text per ride group: who came, and how it went. It may name people, so:

- **Read** by the team's members and platform admins only, like the participant names above (`MemberNamesVisibility`):
  anonymous 401, outsiders 403. No list, `RideDto`, calendar feed, notification or webhook carries it, and no log.
- **Written** by organizers, administrators and platform admins for every group, or by the group's
  `effectiveLeader()` for that group only, **while still a member** (`RideAccessChecker.canLeadGroup`, checked at
  every call; never `createdBy`). A captain who left the team keeps the row in `leader_id` and no right.
- **Both endpoints are `@MemberSessionOnly`**: no OAuth application, device or MCP tool reads or writes a text.
- **A report** is a `MEMBER` report carrying `rideGroupId`, refused to delegated tokens; it keeps its own whole copy
  of the text.
- **Account erasure** deletes the texts the person wrote first or last; `RideDaySweep` does it again at night for an
  account erased by a release that did not know the table.

### Roll call at the start (API-348)

`ride_participations.present_at`: who was there when a group left. Off for every team until its administrators turn
`enable_roll_call` on. It is the one list of registered people that members do not read.

- **Read and written by who may call the roll only**: organizers, administrators and platform admins for every group,
  the group's `effectiveLeader()` while still a member for that group (`RideAccessChecker.canLeadGroup`, checked at
  every call). Anonymous 401, other members (the ticked person included) 403, before the 409 `ROLL_CALL_CLOSED`.
  Captaincy is read at the time of the call: a captain named after the ride reads the ticks still kept.
- **Appears nowhere else**: not in `RideDto`, participant lists, calendar feeds, notifications, SSE events or logs.
  `RideGroupDto.rollCall` carries only the window, to who may call, in the ride detail. Who ticked is not stored.
- **Both endpoints are `@MemberSessionOnly`**: no OAuth application, device or MCP tool reaches them.
- **Open** from 3 hours before the group's start to 30 days after, on a published ride. A tick older than the opening
  (ride postponed) is ignored.
- **Erasure**: `RideDaySweep` erases at night what is past 30 days, older than the opening, or of a deleted account,
  whether or not the team still has the setting on; `AccountErasureService` erases it at once. The ticked person's
  own export holds the time.

### How many people a push reaches (NOTIF-34)

`GET …/rides/{rideSlug}/cancellation-reach` and `GET /api/teams/{teamSlug}/members/push-reach` answer
`available`, `total` and `reachable`. They are derived from personal settings (devices, preferences, mutes).

- **Rights**: the first follows the right to cancel (`RIDE/UPDATE`: organizers, administrators, platform admins), the
  second the right to manage members (`USER_TEAM/CREATE`: **organizers are refused**). Both are
  `@MemberSessionOnly`: no OAuth application, device or MCP tool.
- **Never who**: no identifier, name, reason or breakdown, nothing stored or logged. The exact count of reachable
  people never leaves `PushReachService`.
- **Threshold, applied by the server** (`PushReachService.shown`): a number only from 10 people, with at least 3
  reachable and at least 3 not, **rounded down to ten**; `reachable` is null otherwise, without saying why. The
  figures are written in the privacy policy: change both together.
- **No number at cancellation once a group with someone registered has left**: moving a start back and forth would
  otherwise count any set of people apart.
- **Residual limit**: comparing two readings can still show that one person is reachable when the count crosses a ten.


#### Anonymous Users (not authenticated)

Shown for a cross-team listing; see the visibility rules above for the other cases.

```sql
SELECT te FROM [Entity] te WHERE
    te.team.visibility = 'PUBLIC'
    AND te.visibility = 'PUBLIC'
    AND te.status IN ('PUBLISHED', 'CANCELLED')
    AND TYPE(te) <> Ad  -- Ads require membership
    AND te.team.domain.id = :domainId  -- Multi-tenant isolation
    AND te.deleted = false
    AND te.team.deleted = false
```

#### Authenticated Users
The query uses OR clauses to allow access if ANY condition is met:

1. **Public Content:** Public team + public entity + published status
2. **Team Member:** Active membership + published/cancelled status
3. **Ad Creator:** Own ads (regardless of status)
4. **Organizer:** Team content except DRAFT TeamPages and Ads
5. **Admin:** All team content except DRAFT Ads

### Domain Isolation

All queries enforce multi-tenant isolation by filtering on the current domain:
```sql
AND te.team.domain.id = :domainId
```

### Soft Delete Enforcement

All queries automatically filter deleted entities:
```sql
AND te.deleted = false
AND te.team.deleted = false
```

### Feature Flag Checks

Team features are enforced in queries:
```sql
AND (TYPE(te) <> Trip OR te.team.enableTrips = true)
AND (TYPE(te) <> Ad OR te.team.enableAds = true)
```

---

## Permission Matrix

### Entity Permissions by Role

| Entity | Action | Anonymous | Member | Organizer | Admin |
|--------|--------|-----------|--------|-----------|-------|
| **Team** | LIST | Yes | Yes | Yes | Yes |
| | READ | Public only | Yes | Yes | Yes |
| | CREATE | No | Yes | Yes | Yes |
| | UPDATE | No | No | No | Yes |
| | DELETE | No | No | No | Yes |
| **Ride** | READ | Published+Public | Published | All except DRAFT | All |
| | CREATE | No | No | Yes | Yes |
| | UPDATE | No | No | Yes | Yes |
| | DELETE | No | No | Yes | Yes |
| | JOIN | No | Published only | Published only | Published only |
| **Post** | READ | Published+Public | Published | All except DRAFT | All |
| | CREATE | No | No | Yes | Yes |
| | UPDATE/DELETE | No | No | Yes | Yes |
| **Route** | READ | Published+Public | Published | All except DRAFT | All |
| | LIST_ALL_TEAMS | Yes | Yes | Yes | Yes |
| | CREATE | No | No | Yes | Yes |
| | UPDATE/DELETE | No | No | Yes | Yes |
| **Trip** | READ | Published+Public | Published | All except DRAFT | All |
| | CREATE | No | No | Yes | Yes |
| | JOIN | No | Published only | Published only | Published only |
| **Ad** | READ | No | Yes | Yes | Yes |
| | CREATE | No | Yes | Yes | Yes |
| | UPDATE/DELETE | No | Own only | Own only | Yes |
| **TeamPage** | READ | Published+Public | Published+Public | Published | All |
| | LIST/CREATE | No | No | No | Yes |
| | UPDATE/DELETE | No | No | No | Yes |
| **Asset** | CREATE | No | Yes | Yes | Yes |
| | READ | Depends on parent entity visibility; the logo of a private team is readable by anyone (ledger `API-176`) |
| | UPDATE/DELETE | No | No | Yes | Yes |
| **Comment** | LIST/CREATE | No | Yes | Yes | Yes |
| | UPDATE/DELETE | No | Own only | Yes | Yes |
| **Calendar** | LIST_ALL_TEAMS | No | Yes (or token) | Yes (or token) | Yes (or token) |
| | LIST | No | Yes (or token) | Yes (or token) | Yes (or token) |
| | READ/CREATE/UPDATE/DELETE | No | Yes | Yes | Yes |

### Status-Based Access

| Status | Anonymous | Member | Organizer | Admin |
|--------|-----------|--------|-----------|-------|
| DRAFT | No | No | No | Yes (except Ads) |
| PUBLISHED | Yes (if public) | Yes | Yes | Yes |
| CANCELLED | Yes (if public) | Yes | Yes | Yes |

---

## Security Patterns

### Pattern 1: Service Method Authorization

Always use `@CheckAccess` on service methods that modify or read protected data:

```java
@ApplicationScoped
public class RideService {

    @CheckAccess(entityType = EntityType.RIDE, action = ActionType.CREATE)
    public RideDto createRide(RideRequest request) {
        // Implementation
    }

    @CheckAccess(entityType = EntityType.RIDE, action = ActionType.READ)
    public RideDto getDto(String rideSlug) {
        // Implementation
    }

    @CheckAccess(entityType = EntityType.RIDE, action = ActionType.UPDATE)
    public RideDto updateRide(String rideSlug, RideRequest request) {
        // Implementation
    }
}
```

### Pattern 2: Nested Entity Access

For entities attached to parent entities (Assets, Comments), verify parent access:

```java
@Override
public boolean hasRights(ActionType action, List<Object> params) {
    Context context = pedalonsContext.getContext(params);
    Team team = context.team();

    // ... get parent entity
    TeamEntity parent = asset.getTeamEntity();

    // Delegate to parent's AccessChecker
    securityVerifier.verifyAccess(
        parent.getEntityType(),
        ActionType.READ,
        List.of(team.getSlug(), parent.getSlug())
    );
    return true;
}
```

### Pattern 3: Owner-Based Access

For user-created content (Ads, Comments), allow owner modifications:

```java
case UPDATE, DELETE -> {
    User user = context.user();
    TeamRole teamRole = context.teamRole();
    boolean isOwner = user != null && entity.getCreatedBy().getId().equals(user.getId());
    boolean isPrivileged = teamRole != null && teamRole.isOrganizer();
    yield isOwner || isPrivileged;
}
```

### Pattern 4: Status-Gated Actions

For participatory actions, verify entity status:

```java
case JOIN, LEAVE -> {
    String slug = pedalonsContext.getParam(params, 1);
    Ride ride = rideService.findBySlug(team, slug);
    // Only allow joining published rides, must be team member
    yield teamRole != null && ride.getStatus() == Status.PUBLISHED;
}
```

---

## Request Filters

These JAX-RS filters run before the resource method, in `fr.pedalons.service.security`:

| Filter | Applies to | What it does |
|--------|-----------|--------------|
| `CrossSiteRequestFilter` | Every request carrying the session cookie (`__Host-refresh_token`, or the old `refresh_token` still read for 30 days) and no bearer | Rejects cross-site state-changing requests. The cookie is `SameSite=Lax` (the SSR server must read it on a document request from an external link), so this filter is the CSRF choke point for the cookie-authenticated endpoints |
| `TileTokenFilter` | Methods annotated `@TileTokenAuth` | Turns a valid `?t=` tile token (short-lived, see `TileTokenService`) into claims `PedalonsQueryContext` picks up. MapLibre fetches tiles itself and cannot send a header |
| `BiketeamM2MFilter` | Methods annotated `@BiketeamM2M` | Checks `X-Biketeam-Migration-Secret` (constant-time) on `/api/internal/biketeam-migration`; a bare 404 when the feature is disabled |
| `DeviceSessionFilter` | Every request carrying an access token: every one names its session (`sid`), the site's and the app's included (ledger `API-273`) | 401 when the session is revoked, expired or missing (the immediate sign-out of `API-268`), and the one that reads it once for the request |
| `MemberSessionFilter` | Methods annotated `@MemberSessionOnly` | 403 to a delegated token: a session with a `deviceClient` (OAuth application, Karoo, Garmin) |

`RequestBodyLimitFilter` (`fr.pedalons.infrastructure.http`) is a Vert.x filter that runs after authentication and
bounds what is read into memory, 413 past it (ledger `SEC-44`): 128 KB for a caller without a valid token and for
`/api/auth/` whoever calls, 8 MB for any other body that is not multipart. `max-form-attribute-size` gives the JSON part
of a multipart body the same 8 MB; only uploaded files, which go to disk, may reach `max-body-size` (100 MB).

`TileTokenFilter` and `BiketeamM2MFilter` are narrow on purpose: the token or secret authenticates only the methods
carrying the annotation, nothing else.

---

## OIDC (API-268)

The platform is an OpenID Connect provider for its own OAuth flow (`API-199`), one issuer per domain.

- **Public endpoints**: `/.well-known/openid-configuration` and `/.well-known/oauth-authorization-server`
  (routed to the backend by Traefik), `GET /api/oauth/jwks` (one key set per environment, shared by its domains).
  Unknown host: 404 `DOMAIN_NOT_FOUND`.
- **`GET /api/oauth/userinfo`** answers any access token (site, app, application, unit) with `sub`, `name`,
  `email`, `email_verified`, `picture`, `locale`, `zoneinfo`, **never** the platform role, the connected services,
  the planner quota or the internal id. Without a valid token or with a revoked session: 401.
- **`POST /api/oauth/revoke`** (RFC 7009) closes a session of an OAuth application (`oauth:` client) of the
  caller's domain, given its access or its refresh token; whatever the outcome it answers 200, so the endpoint tells
  nothing about a token. A session of the site, the app or a unit is never closed by it.
- **The `id_token`** is issued at the code exchange only when `openid` was granted; it has `aud` = `client_id`,
  no `userId`, `domainId` or `groups`, and is refused as a bearer. No application can bear the audience of the API:
  a declared `client_id` is generated (`pdl_` + 128 random bits), never chosen, and cannot hold `:` or `/`, the form
  kept for internal clients.
- **`authorization_response_iss_parameter_supported: true`** (RFC 9207): the redirection of a success **and** of a
  refusal carries `iss`. The refusal address is built by the server (`GET /api/oauth/authorize`, below), never by a
  client.
- **`GET` and `POST /api/oauth/userinfo`** (OIDC Core §5.3.1) answer the same; the token comes from the
  `Authorization` header only.
- **What survives a sign-out, up to 15 minutes**: a tile token (`@TileTokenAuth`), a change stream (SSE) already
  open, and, until step 2 of the deployment, a token of the previous form handed to a third party.

---

## OAuth applications (API-201)

An application that asks for access to an account is **declared** by a member (`oauth_clients`, one table per
environment, rows scoped by `domain_id`): a generated public `client_id`, a name, the owner and one to five return
addresses; ten per account. Without a declared application, no code is issued.

- **Exact `redirect_uri`** (`OAuthRedirectUris`, the only place that decides): `https`, the loopback
  `http://127.0.0.1` / `http://[::1]` (any port at authorization, RFC 8252 §7.3; `localhost` refused), or a private
  scheme named after a reversed domain (`fr.pedalons` reserved). No fragment, no `user@`, no executable scheme, no
  invisible character; normalized once, when declared, then compared byte for byte (loopback port apart). The
  exchange replays the comparison against the addresses declared **at that moment**.
- **No open redirector.** `GET /api/oauth/authorize` reads and validates the request before anything is shown: the
  site and the app display what it answers (the registered name, the address, the scopes) and use the refusal
  address it **builds** (`error=access_denied`, `state`, `iss`). An unknown `client_id` (also: another domain's),
  an unregistered `redirect_uri` or any malformed request is an error on the page, **never** a redirection, even
  when the client and the address are right. `POST /api/oauth/authorize` revalidates the same way.
- **The owner is never shown.** The consent screen, the list of a member's accesses and the read of the request carry
  the registered name and the `client_id`, never the owner's name or id (`API-144`); the owner learns only a
  **count** of members using the application. The platform admin's list (`/api/admin/oauth-clients`, `@Admin`)
  does carry the owner, as for any account (`member || platformAdmin`). A declared name is refused when it contains
  « pedalons » (accents and case ignored), and goes through the content filter.
- **Management is member-only**: the four operations of `/api/users/me/oauth-clients` and the read of the request
  are `@MemberSessionOnly` — an application declares, lists and deletes no other.
- **One deletion point**, `OAuthClientDeletion`: the client row first, then its sessions revoked, then its codes
  deleted, in the caller's transaction. It serves the owner, the platform admin and the erasure of an account (which
  ends the accesses other members gave to the applications of the erased one).
- **No foreign key** from sessions or codes to the client: the link is `auth_sessions.device_client =
  'oauth:<client_id>'` and `oauth_authorization_codes.client_id`, which the previous release still writes during a
  rolling update. Integrity comes from three things: that single deletion point; a **`FOR SHARE` lock on the client
  row** taken by every write that cites it (issuing a code, exchanging it, renewing), **client first, then code or
  session**, so a deletion either waits for the write and then sees its session, or finishes first and the write
  finds no client; and a **nightly sweep** (`AuthCleanupScheduler`) that revokes any `oauth:` session and deletes any
  code whose client is not in the table, **for the person's own domain** — except a `client_id` holding `:`, the
  form of internal clients, whose codes expire on their own. The sweep of sessions applies the same exemption
  (`revokeOrphanOAuthSessions`: `position(':' in substr(device_client, 7)) = 0`), which it did not before `API-307`: without
  it every night would have revoked the sessions of the built-in client.
- **Built-in client `pedalons:mcp` « Pédalons MCP » (`API-307`).** The local MCP package (`npx @glandais/pedalons-mcp`)
  has no owner, so it is a constant of the code (`BuiltinOAuthClients`), in no table and outside the ten-per-account
  cap. Its `client_id` holds `:` (an internal client's: refused to a declared application by
  `TokenClaims.isReservedClientId`, left alone by both sweeps). Return addresses are `http://127.0.0.1/callback` and
  `http://[::1]/callback` only (free port, RFC 8252 §7.3; never `localhost`, https or a private scheme), so the screen
  comes back every time (the loopback rule of `API-270`). `OAuthClientResolver` is the one place a client is found: a
  `client_id` with `:` other than a built-in one is never resolved, so `alias:<tsid>` (whose codes share
  `oauth_authorization_codes`) cannot be redeemed at the public token endpoint. A client in no table has **no
  remembered consent** (`oauth_consents.oauth_client_id` is a foreign key to the table): `remembered` is refused
  (`OAUTH_CONSENT_REQUIRED`), and « new » scopes are computed from the member's live accesses. The platform admin lists them per domain and can only cut
  their accesses (`/api/admin/oauth-clients/unregistered`, client_id in the body).
- **Client metadata documents (`API-306`).** A `client_id` may be an https URL naming a JSON document (draft-ietf-oauth-client-id-metadata-document),
  off unless `PEDALONS_OAUTH_CLIENT_METADATA_ENABLED`. The document is **read only at `GET` and `POST /api/oauth/authorize`
  of a signed-in member** (`@MainSiteOnly @MemberSessionOnly`), after every check of the request's form, through
  `PublicAddressGuard` (the host is resolved once, every address must be public, the address checked is the one called, no
  redirect, https, 200 + JSON + no content encoding, 8 KiB, 2/3/4 s, one try), a cache (5 min, a failure 1 min) and a rate limit
  per member and global. **The token endpoint never reads a document**: it is anonymous, a read there would make the API a
  request relay. The exchange and the renewal trust the code (checked against the document at most five minutes before) and
  the session; they check the form of the id and the blocked hosts again (a host blocked afterwards stops renewing), not the
  return addresses: an exception to « the exchange replays the comparison » for these clients. The `client_id` must equal the
  document's, byte for byte, hold no secret or `jwks`, and neither its host nor a platform host (`blocked-hosts`, the
  domain, its aliases) may be the platform's (« no application can bear the audience of the API »). `client_name` goes
  through `OAuthClientService.checkName`; `logo_uri` and the other links are never read nor shown. **No remembered consent**
  (the document may change after the agreement, and a lapsed domain bought again would inherit it): the screen comes back
  every time and shows « not vetted », the host of the document and the host of the return address. `http://localhost` is a
  return address of a document only (loopback rank); a declared application still cannot register it. Every failure is one
  answer (`OAUTH_CLIENT_METADATA_INVALID`), logged with its reason, so it is no oracle on what the server can reach.
- **The renewal takes `client_id`**, compared with the session's and checked against the table, before anything
  rotates: a wrong `client_id` renews nothing.
- **The clean cut**: `V123` deletes every code and every `oauth:` session; from then on only a declared application
  obtains a code (`docs/OPERATIONS.md` « OAuth applications »).
- **What stays true of an application's access** (`API-203`, `API-199`): public clients without a secret, PKCE `S256`
  mandatory, no platform admin bypass, no OAuth2 `securityScheme` in the contract. A declared application is **not
  vetted**: the consent screen says so, the ten-per-account cap and the admin's list and deletion are the safeguards
  against a phishing application whose consent screen would be genuine.

---

## Central sign-in of team domains (API-269)

A team's own domain (a `DomainAlias`) authenticates nobody itself: it is an **internal client of the main site**
(`client_id` `alias:<alias TSID>`, never in `oauth_clients`, a colon being reserved to internal clients). Four endpoints
under `/api/auth/central` (`CentralSignInResource`, `CentralSignInService`): `start` and `callback` on the alias,
`authorize` (read, anonymous; issue, `@MemberSessionOnly`) on the main site.

- **One return address**, `<alias origin>/api/auth/central/callback`, whose origin must name exactly the alias's host
  (`AliasUrls`, checked when the alias is saved and again on every use). Every redirect `Location` is absolute and built
  from a validated value; `next` goes through the allow-list `SafeNextPath`, at `start`, in the cookie and again at the
  callback.
- **PKCE and `state` are drawn by the backend** at `start` and kept in the cookie **`__Host-central_signin`** of the alias
  (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, 10 minutes). The verifier never leaves it; the exchange happens inside
  the `callback` and nowhere else. **Why `__Host-`**: the threat is a forced sign-in into the *attacker's* account (login
  CSRF): the attacker gets a valid cookie and code for their own account without effort, so everything rests on their
  not being able to plant their cookie in the victim's browser. A neighbouring subdomain (hosted by a third party at the
  club, or another alias of the same domain name) can plant `Domain=` cookies; the prefix forbids it. A signed cookie or
  server-side state would not change this. The cookie is read under its prefixed name only (without the prefix only where
  `pedalons.auth.cookie.secure` is false: dev and test).
- **The code**: two minutes, hashed, single use, **burned before any check** (so a failed attempt cannot be replayed), one
  pending per person and alias. Only `callback` exchanges it; `POST /api/oauth/token` finds no client for it, answers
  `invalid_grant` and burns it; the callback in turn refuses the code of a declared client.
- **Never a silent sign-in**: the main site's page always shows « Continue as … » to someone who arrives signed in, and
  the issue requires the **bearer token**, never the cookie alone (`@MemberSessionOnly`: an application's or a meter's token
  is refused). After a sign-in typed on that page itself the code goes out without another click.
- **`@MainSiteOnly`** (`MainSiteFilter`): nineteen operations answer 403 `SIGN_IN_ON_MAIN_SITE` on an alias — password
  and code sign-in, sign-up, verification, address change (request and confirmation), forgotten and reset password, the
  four passkey ceremonies, the OAuth consent (read, re-authentication ticket and issue), approval and refusal of a meter pairing. Still allowed:
  `refresh`, `logout`, `logout-all`, passkey list and deletion, the meters' own calls. `MainSiteOnlyTest` checks by
  reflection that no `@POST @PermitAll` method of `AuthResource` and `PasskeyResource` (bar `refresh` and `logout`) and
  no `@MemberSessionOnly` method of `DeviceOAuthResource` lacks it.
- **A session opened on an alias is bound to it** (`auth_sessions.alias_id`): it refreshes there only (a main-site session
  does not refresh on an alias either), and its **access tokens are worth nothing elsewhere** — `LiveSession.aliasId`,
  read with the session on every request by `CallerSession`, makes `DeviceSessionFilter` answer 401 on another host. One
  direction only: a main-site token still works on an alias. A successful callback revokes the alias session whose cookie
  it replaces. **No platform right on an alias** (`PedalonsQueryContext.isPlatformAdmin()` is false there).
- **Passkeys have one RP ID**, the host of the parent domain, and are managed on the main site only.
- **The binding relies on `sid`**, which every access token carries since ledger `API-273` (before, only the target form
  of `API-268` did, and `start` refused while it was off).
- **Residual risk (accepted, plan question Q1)**: an alias host that escapes the club (hijacked DNS, an expired name bought
  by someone else, a malicious operator) can, by phishing, collect **full sessions** of the account (all its teams of the
  domain). Mitigations: the screen names the host, the return origin can only be the alias's, its sessions and tokens are
  worth nothing elsewhere, nothing that would give a hold beyond the alias is allowed there. **Disabling or deleting the
  alias** revokes its sessions, cuts their tokens at once and deletes its pending codes. What it does **not** erase is what
  the sessions did while alive: invitations sent, roles changed, a webhook set (for an administrator), a calendar token
  read, a notification device registered, content published, an account deleted. After a suspected hijack, reread the
  invitations, roles and webhooks of the alias's teams and warn its members. Hence the rule: an alias only for a name
  whose DNS the club holds and whose expiry it watches.
- **The session cookie is `__Host-refresh_token`** when `pedalons.auth.cookie.secure` is on (`Secure`, `Path=/`, no
  `Domain`, `HttpOnly`), so a neighbouring subdomain cannot plant a session of its own in a victim's browser (login CSRF,
  `SEC-61`); plain `refresh_token` where Secure is off (dev, test). One reading rule, `RefreshTokenCookieFactory.select`:
  a cookie under the current name alone counts, even blank or invalid, never a fallback to the old name; only when it is
  absent, Secure is on and the request is **not on an alias** is the old `refresh_token` read, for the 30 days of the
  transition. On an alias, and on an unresolved site, the old name is never read: the hole is closed at once there.
  Issuing a session removes the old name (paths `/` and `/api`) then sets the new cookie last; revoking clears both names.
  The old name goes in a later release (`SEC-63`). `__Host-` cookies are read from the raw `Cookie` header, split on `;`
  only (`RefreshTokenCookieFactory.cookieValue`), never through `@CookieParam` or `HttpHeaders.getCookies()`: RESTEasy
  also splits on commas, so a neighbour could smuggle the name in another cookie's value.

---

## Moderation

Members report content and other members (`fr.pedalons.service.moderation`). A report is filed in a team,
and only about something the reporter can read there — anything else is a 404. The reporter stops
seeing the target at once; at `ReportService.AUTO_HIDE_REPORTERS` (3) distinct reporters the content
is hidden from every member but the team's moderators until one of them decides
(`ModerationService`). Moderators are the team's organizers and admins, plus platform admins; a
moderator never sees nor decides a report that targets them. Members can also block another user
(`UserBlockService`).

---

## Developer Guidelines

### Adding a New Entity Type

1. **Create AccessChecker implementation:**
```java
@ApplicationScoped
public class MyEntityAccessChecker implements AccessChecker {
    @Inject PedalonsQueryContext pedalonsContext;
    @Inject MyEntityService myEntityService;

    @Override
    public EntityType getType() {
        return EntityType.MY_ENTITY;
    }

    @Override
    public boolean hasRights(ActionType action, List<Object> params) {
        Context context = pedalonsContext.getContext(params);
        Team team = context.team();
        User user = context.user();
        TeamRole teamRole = context.teamRole();

        return switch (action) {
            case CREATE -> teamRole != null && teamRole.isOrganizer();
            case READ -> {
                String slug = pedalonsContext.getParam(params, 1);
                myEntityService.findBySlug(team, slug); // throws 404 if not found
                yield true; // SQL filtering handles visibility
            }
            case UPDATE, DELETE -> teamRole != null && teamRole.isOrganizer();
            case LIST, LIST_ALL_TEAMS, JOIN, LEAVE -> false;
        };
    }
}
```

2. **Add EntityType enum value** in `fr.pedalons.enums.EntityType`

3. **Annotate service methods:**
```java
@CheckAccess(entityType = EntityType.MY_ENTITY, action = ActionType.CREATE)
public MyEntityDto create(String teamSlug, MyEntityRequest request) { }

@CheckAccess(entityType = EntityType.MY_ENTITY, action = ActionType.READ)
public MyEntityDto getDto(String teamSlug, String entitySlug) { }
```

Note: Method parameters are passed to the AccessChecker. The first parameter should be `teamSlug` for team-scoped entities.

4. **If extending TeamEntity,** SQL filtering is automatic via `TeamEntityRepository`

### Security Checklist for New Endpoints

- [ ] REST endpoint has `@RolesAllowed` or `@PermitAll`
- [ ] Service methods have `@CheckAccess` annotations
- [ ] AccessChecker handles all relevant ActionTypes
- [ ] For TeamEntity subclasses, repository extends `TeamEntityRepository`
- [ ] Soft-delete is respected (`deleted = false` filtering)
- [ ] Feature flags are checked if applicable

### Common Mistakes to Avoid

1. **Missing @CheckAccess:** Always annotate service methods, not just REST endpoints
2. **Wrong ActionType:** Use DELETE for deletion, not CREATE
3. **Forgetting status checks:** JOIN/LEAVE should verify PUBLISHED status
4. **Ignoring visibility:** READ access should consider entity visibility, not just existence
5. **Direct repository access:** Use service methods to ensure security checks are applied

### Testing Security

```java
@QuarkusTest
class RideSecurityTest {

    @Test
    void nonMemberCannotCreateRide() {
        // Setup: user not member of team
        given()
            .auth().oauth2(userToken)
            .contentType(ContentType.JSON)
            .body(rideRequest)
        .when()
            .post("/api/teams/{teamSlug}/rides", teamSlug)
        .then()
            .statusCode(403);
    }

    @Test
    void memberCannotUpdateOthersRide() {
        // Only organizers can update rides
    }
}
```

---

## Security Contact

For security vulnerabilities or concerns, contact the development team directly.

---

*Document Version: 1.3*
*Last Updated: September 2026*
*Updated: PUBLIC_UNLISTED visibility, password auth, `@Public` and name-bound annotations, request filters, moderation*
