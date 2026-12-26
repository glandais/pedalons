package fr.pedalons.dto.error;

public enum ErrorCode {
  BAD_REQUEST,
  /**
   * A draft's scheduled publication date more than 5 minutes in the past, and not the one already
   * stored — HTTP 400 (docs/LEDGER_*.md WEB-349).
   */
  PUBLISH_AT_IN_PAST,
  NOT_FOUND,
  UNAUTHORIZED,
  FORBIDDEN,
  INTERNAL_ERROR,
  UNKNOWN,
  VALIDATION,
  BUSINESS_RULE,
  LAST_ADMIN,
  // Deleting an account that is the last admin of a team others still belong to.
  SOLE_TEAM_ADMIN,
  /**
   * Deleting an account that is the last admin of a team migrated from biketeam, members or not: the
   * team would go with it while biketeam keeps redirecting its old addresses there.
   */
  SOLE_MIGRATED_TEAM_ADMIN,
  /**
   * Deleting a team migrated from biketeam: biketeam redirects its old addresses there, and would
   * then send them to a 404. The switch-over is cancelled on biketeam instead (docs/LEDGER_*.md
   * MIG-5).
   */
  MIGRATED_TEAM,
  /** A participation to a ride or a trip already made — HTTP 409. */
  ALREADY_REGISTERED,
  /** Joining a team the caller already belongs to — HTTP 409. */
  ALREADY_MEMBER,
  /** A passkey already registered on this account (same credential) — HTTP 400. */
  PASSKEY_ALREADY_REGISTERED,
  NOT_REGISTERED,
  INVALID_SLUG,
  SLUG_TAKEN,
  /**
   * A permanent deletion was asked on an entity that is not in the trash — HTTP 409. Only a
   * soft-deleted entity can be erased.
   */
  ENTITY_NOT_DELETED,
  /**
   * A permanent deletion of a route that a ride group, a trip or a trip stage still uses, deleted
   * ones included — HTTP 409, with {@link RouteInUseDetails}.
   */
  ROUTE_IN_USE,
  USER_NOT_SYNCED,
  GROUP_FULL,
  RIDE_PAST,
  /**
   * A message to the registered riders of a ride that takes none: draft, cancelled, deleted, or every
   * targeted group already left — HTTP 409 (docs/LEDGER_*.md NOTIF-33).
   */
  RIDE_MESSAGE_CLOSED,
  /** Nobody but the sender is registered where the message was to go — HTTP 409 (NOTIF-33). */
  RIDE_MESSAGE_NO_RECIPIENT,
  /**
   * Too many messages sent today, for this ride or by this person — HTTP 429 with a Retry-After up
   * to a day (docs/LEDGER_*.md NOTIF-33).
   */
  RIDE_MESSAGE_RATE_LIMITED,
  /** Too many messages sent in the last minute — HTTP 429 with a Retry-After (MSG-2). */
  MESSAGE_RATE_LIMITED,
  /**
   * Messaging cannot be turned on: this environment has no key to encrypt the messages with — HTTP
   * 409 (MSG-2).
   */
  MESSAGING_NOT_CONFIGURED,
  /**
   * The ride takes no after-ride text: the group has not left, the ride is not published, or the
   * team turned the feature off — HTTP 409 (API-347).
   */
  RIDE_STORY_CLOSED,
  /** Someone saved the group's after-ride text in the meantime — HTTP 409 (API-347). */
  RIDE_STORY_CONFLICT,
  /**
   * The group's roll call is not open: the team has it off, the ride is not published, or now is
   * outside its window — HTTP 409 (API-348).
   */
  ROLL_CALL_CLOSED,
  /**
   * An update carried an {@code expectedVersion} that is no longer the ride's: someone saved it in
   * between (or it was published on schedule) — HTTP 409, nothing changed (docs/LEDGER_*.md WEB-253).
   */
  RIDE_VERSION_CONFLICT,
  /** The same for a trip: its {@code expectedVersion} is stale — HTTP 409 (docs/LEDGER_*.md API-300). */
  TRIP_VERSION_CONFLICT,
  /** Joining a trip whose last stage has left (docs/LEDGER_*.md API-161). */
  TRIP_FINISHED,
  INVALID_VISIBILITY,
  /**
   * A ride or a trip visible outside its team would use a {@code TEAM} route, or a route would go
   * {@code TEAM} under such a container — HTTP 400, with {@link IncompatibleVisibilityDetails}
   * listing the routes or the usages at fault (docs/LEDGER_*.md API-176).
   */
  INCOMPATIBLE_VISIBILITY,
  /** No longer emitted: replaced by {@link #INCOMPATIBLE_VISIBILITY} (docs/LEDGER_*.md API-176). */
  PUBLIC_TRIP_PRIVATE_ROUTE,
  GPX_FAILURE,
  FILE_REQUIRED,
  FILE_TYPE_REJECTED,
  FILE_DETECTION_FAILED,
  FILE_TOO_LARGE,
  TOO_MANY_TEAM_PAGES,
  GPX_EMPTY,
  /** The tracks of a GPX add up to more than GpxLimits.MAX_TRACK_DISTANCE_METERS (SEC-6). */
  GPX_TOO_LONG,
  /** A GPX merge got fewer than GpxLimits.MIN_MERGE_FILES or more than MAX_MERGE_FILES files. */
  GPX_MERGE_FILE_COUNT,
  /** The files of a GPX merge hold more than GpxLimits.MAX_MERGE_TRACKS tracks together. */
  GPX_MERGE_TOO_MANY_TRACKS,
  ROUTE_PLANNER_DISABLED,
  /** The planner state of a request is malformed, out of bounds or sent with points — HTTP 400. */
  PLANNER_STATE_INVALID,
  /** A GPX file too long or with too many tracks to be loaded in the editor — HTTP 400. */
  PLANNER_IMPORT_TOO_LARGE,
  /** The routing provider's monthly quota is spent (Stadia Maps answered 429) — HTTP 503. */
  ROUTING_QUOTA_EXCEEDED,
  /** The two points are further apart than the provider routes (Valhalla code 154) — HTTP 400. */
  ROUTING_SEGMENT_TOO_LONG,
  /** No path between the two points, or no road near one of them — HTTP 400. */
  ROUTING_NO_ROUTE,
  /** The routing provider failed, timed out or could not be reached — HTTP 503. */
  ROUTING_UNAVAILABLE,
  /**
   * A route planner quota of the free plan is spent — HTTP 403, with {@link PlannerQuotaDetails}
   * (docs/LEDGER_*.md BILL-10): the team's monthly saves, or the caller's own in the GPX tools.
   * Refuses the save of a drawn track and the route calculation; a GPX import stays open.
   */
  PLANNER_QUOTA_REACHED,
  /**
   * The caller made too many route calculations today (UTC), whatever the plan — HTTP 429 with a
   * Retry-After up to the next day (docs/LEDGER_*.md BILL-10).
   */
  ROUTING_DAILY_LIMIT_REACHED,
  /**
   * The caller saved dated GPX previews asking for new forecasts too many times today (UTC) — HTTP
   * 429 with a Retry-After up to the next day (docs/LEDGER_*.md API-154). The same save without a
   * date passes.
   */
  PREVIEW_FORECAST_DAILY_LIMIT_REACHED,
  /**
   * The save would date one more GPX preview than the departures to come an account may hold on this
   * domain — HTTP 400 (docs/LEDGER_*.md WEB-133). Past departures do not count. Unlike the daily
   * limit above, waiting until tomorrow does not help: a date has to go.
   */
  PREVIEW_UPCOMING_DATED_LIMIT_REACHED,
  /**
   * Route generator (docs/LEDGER_*.md API-198, lot 3), HTTP 400: no road of the team that the type
   * admits lies within 2 km of the start.
   */
  GENERATOR_START_TOO_FAR,
  /** Route generator, HTTP 400: no road of the team that the type admits lies within 2 km of the end. */
  GENERATOR_END_TOO_FAR,
  /** Route generator, HTTP 400: the distance is shorter than the way from the start to the end. */
  GENERATOR_DISTANCE_TOO_SHORT,
  /**
   * Route generator, HTTP 400: the roads the team rides around the start do not add up to what
   * this distance needs (or the team rides none).
   */
  GENERATOR_NETWORK_TOO_SMALL,
  /**
   * Route generator, HTTP 400: the start or the end is outside the region the generator covers
   * (lot 3b).
   */
  GENERATOR_OUT_OF_COVERAGE,
  /**
   * Route generator, HTTP 400: the team's roads are not prepared for the generator yet (they are
   * every night); a request towards discovery (cursor 1) needs no preparation.
   */
  GENERATOR_NETWORK_NOT_READY,
  /**
   * Route generator, HTTP 503: the engine is switched off, unreachable, its graph unavailable or
   * not configured for this environment.
   */
  GENERATOR_UNAVAILABLE,
  /** Route generator, HTTP 400: no route fits the request. */
  GENERATOR_NO_ROUTE,
  /**
   * The caller asked the route generator too often (30 per 15 minutes) — HTTP 429 with a
   * Retry-After.
   */
  ROUTE_GENERATOR_RATE_LIMITED,
  /**
   * The route generator has no free slot for the request, or ran out of its time
   * budget — HTTP 503; the caller may try again.
   */
  ROUTE_GENERATOR_BUSY,
  /**
   * The caller asked for the weather at a point too often (60 per 15 minutes) — HTTP 429 with a
   * Retry-After (docs/LEDGER_*.md API-232).
   */
  DEPARTURE_WEATHER_RATE_LIMITED,
  /**
   * Route retouch (docs/plans/archive/2026-11-24-retouche-parcours-lot7c.md), HTTP 400: the route's street
   * edges are not computed for its current track yet (the analysis runs after a save, and every
   * night); try again later.
   */
  ROUTE_RETOUCH_NOT_READY,
  /**
   * Route retouch, HTTP 400: this route cannot be retouched (several tracks, too short, too long,
   * a track the engine cannot match to its map, or a route removed).
   */
  ROUTE_RETOUCH_UNSUPPORTED,
  /**
   * Route retouch, HTTP 400: the track doubles back over itself in a way the engine cannot follow
   * (about one track in twenty); edit it in the planner, or generate a new route.
   */
  ROUTE_RETOUCH_ORDER_ANOMALY,
  /** Route retouch, HTTP 400: the distance asked is too close to the route's own. */
  ROUTE_RETOUCH_CHANGE_TOO_SMALL,
  /** Route retouch, HTTP 400: the distance asked is too far from the route's (30 percent at most). */
  ROUTE_RETOUCH_CHANGE_TOO_LARGE,
  /**
   * Route retouch, HTTP 400: nothing shorter came out. A normal answer, not a failure: only about
   * half of the routes shorten (a third for a one-way route).
   */
  ROUTE_RETOUCH_NO_SHORTER,
  /**
   * Route creation, HTTP 400: the parent named by {@code RouteRequest.lineage} is not a route of
   * this team that the caller may read and that is not deleted (docs/LEDGER_*.md API-246).
   */
  ROUTE_LINEAGE_INVALID,
  /**
   * Saving a proposal of the generator or of a retouch, HTTP 409: the proposal named by its
   * fingerprint is no longer among those the generator or the retouch gives again for the same
   * request (the team's roads were prepared again in the night, a new engine, a share of unpaved
   * searched for in a limited time, a source redrawn). Nothing is stored, no planner save is
   * counted, only the window of requests is drawn on (docs/LEDGER_*.md API-308).
   */
  ROUTE_PROPOSAL_CHANGED,
  /** Route retouch, HTTP 400: no proposal for this lengthening or this new finish. */
  ROUTE_RETOUCH_NO_PROPOSAL,
  /** Route retouch, HTTP 400: the route does not reach the new finish without a U-turn. */
  ROUTE_RETOUCH_END_UNREACHABLE,
  /**
   * The geocoder failed, timed out, could not be reached or its quota is spent, while resolving the
   * position of a picked place (GET /api/geocode/place) — HTTP 503.
   */
  GEOCODING_UNAVAILABLE,
  /**
   * The caller spent their daily geocoder credit budget (UTC day), whatever the plan, resolving a
   * picked place (GET /api/geocode/place) — HTTP 429 with a Retry-After up to the next day
   * (docs/LEDGER_*.md API-313). The search answers an empty list instead.
   */
  GEOCODING_DAILY_LIMIT_REACHED,
  INVALID_FORMAT,
  INVALID_TIMEZONE,
  RENTAL_PERIOD_MISSING,
  STATUS_INVALID,
  /** No longer emitted: replaced by {@link #INCOMPATIBLE_VISIBILITY} (docs/LEDGER_*.md API-176). */
  PUBLIC_RIDE_PRIVATE_ROUTE,
  // Auth errors
  INVALID_CREDENTIALS,
  /** Too many wrong passwords lately for this address (SEC-7). */
  LOGIN_RATE_LIMITED,
  EMAIL_NOT_VERIFIED,
  EMAIL_ALREADY_EXISTS,
  TOKEN_INVALID,
  TOKEN_EXPIRED,
  SESSION_EXPIRED,
  PASSWORD_NOT_SET,
  PASSKEY_NOT_FOUND,
  /**
   * The device did not verify the person (fingerprint, face, code) when creating or using a passkey
   * (docs/LEDGER_*.md SEC-60). HTTP 400 at registration, 403 at sign-in.
   */
  PASSKEY_USER_VERIFICATION_REQUIRED,
  USER_NOT_FOUND,
  DOMAIN_NOT_FOUND,
  TEAM_NOT_FOUND,
  TEAM_CREATION_DISABLED,
  TEAM_JOIN_NOT_ALLOWED,
  /**
   * The team is on a tier whose member cap is reached — HTTP 409, with {@link
   * TeamMemberLimitDetails} carrying the cap and the count it was compared to (docs/LEDGER_*.md
   * BILL-10).
   */
  TEAM_MEMBER_LIMIT_REACHED,
  // GPS service errors
  GPS_SERVICE_ALREADY_CONNECTED,
  GPS_SERVICE_NOT_CONNECTED,
  GPS_SERVICE_NOT_CONFIGURED,
  GPS_INVALID_STATE,
  GPS_STATE_EXPIRED,
  /**
   * The service refused the user's token even after a refresh, or (Garmin) the course permission
   * was withdrawn: only connecting the service again helps — HTTP 409 (docs/LEDGER_*.md API-126).
   */
  GPS_RECONNECT_REQUIRED,
  /**
   * The service asked us (429) to wait before calling it again for this user — HTTP 429, {@code
   * Retry-After} in seconds (docs/LEDGER_*.md API-126).
   */
  GPS_RATE_LIMITED,
  /** The service failed or refused the upload for another reason — HTTP 503. */
  GPS_UPLOAD_FAILED,
  GPX_NOT_FOUND,
  // Device code flow errors (RFC 8628)
  AUTHORIZATION_PENDING,
  /**
   * The device polls /token faster than its interval: still pending, and the interval of this code
   * grew by 5 seconds (RFC 8628 §3.5, docs/LEDGER_*.md AUD-27) — HTTP 400.
   */
  SLOW_DOWN,
  /** Too many unknown pairing codes lately, on this account or on the whole domain (SEC-4). */
  DEVICE_CODE_RATE_LIMITED,
  // OAuth applications (docs/LEDGER_*.md API-201)
  /** The client_id is that of no application declared on this domain — HTTP 400. */
  OAUTH_CLIENT_UNKNOWN,
  /** A usable redirect_uri that is none of the application's registered ones — HTTP 400. */
  OAUTH_REDIRECT_URI_NOT_REGISTERED,
  /** A return address refused at registration — HTTP 400. */
  OAUTH_REDIRECT_URI_INVALID,
  /** An application name refused at registration — HTTP 400. */
  OAUTH_CLIENT_NAME_INVALID,
  /** The account already declared the maximum number of applications — HTTP 409. */
  OAUTH_CLIENT_LIMIT_REACHED,
  /**
   * The scope of an authorization request is absent, empty or holds a value the server does not know
   * — HTTP 400 (docs/LEDGER_*.md API-270).
   */
  OAUTH_SCOPE_INVALID,
  /** A prompt other than none, login or consent — HTTP 400 (docs/LEDGER_*.md API-270, API-275). */
  OAUTH_REQUEST_UNSUPPORTED,
  /**
   * The {@code resource} (RFC 8707) of an authorization request is not one this server knows, or
   * more than one was sent — HTTP 400 (docs/LEDGER_*.md API-305).
   */
  OAUTH_TARGET_INVALID,
  /**
   * The document a {@code client_id} points to could not be read or is not valid, or the client_id
   * is not an acceptable URL — HTTP 400, shown in place (docs/LEDGER_*.md API-306). Always the same
   * answer, whatever went wrong: it must not tell what the server could reach.
   */
  OAUTH_CLIENT_METADATA_INVALID,
  /**
   * Too many metadata documents read for this member or for the server lately — HTTP 429 with
   * {@code Retry-After} (docs/LEDGER_*.md API-306).
   */
  OAUTH_CLIENT_METADATA_RATE_LIMITED,
  /**
   * An approval without a screen that no remembered consent covers, or towards an address that is
   * not a plain https one — HTTP 400 (docs/LEDGER_*.md API-270).
   */
  OAUTH_CONSENT_REQUIRED,
  /**
   * The request asks for a new or a recent sign-in (prompt=login, max_age) and the caller's is not
   * one: sign in again, then send the ticket of the request — HTTP 400, never 401, which the clients
   * take for an expired token (docs/LEDGER_*.md API-275).
   */
  OAUTH_REAUTHENTICATION_REQUIRED,
  /**
   * An application's token lacks the scope the operation needs — HTTP 403, with {@code
   * WWW-Authenticate: Bearer error="insufficient_scope"} (docs/LEDGER_*.md API-270).
   */
  INSUFFICIENT_SCOPE,
  // Central sign-in (docs/LEDGER_*.md API-269)
  /** A MainSiteOnly operation called on a team's own domain — HTTP 403. */
  SIGN_IN_ON_MAIN_SITE,
  /** A central sign-in request that is malformed, or names no usable alias — HTTP 400. */
  CENTRAL_SIGN_IN_INVALID,
  // Admin errors
  GPS_CREDENTIAL_ALREADY_EXISTS,
  GPS_TOKEN_EXCHANGE_FAILED,
  ENCRYPTION_FAILED,
  DECRYPTION_FAILED,
  // Domain alias errors
  DOMAIN_ALIAS_NOT_FOUND,
  DOMAIN_ALIAS_HOSTNAME_EXISTS,
  DOMAIN_ALIAS_TEAM_MISMATCH,
  /** An alias base URL that is not exactly its own origin — HTTP 400 (docs/LEDGER_*.md API-269). */
  DOMAIN_ALIAS_BASE_URL_INVALID,
  // GDPR data export errors
  EXPORT_IN_PROGRESS,
  EXPORT_RATE_LIMITED,
  // Ride groups
  RIDE_GROUP_LEADER_NOT_MEMBER,
  /**
   * A programme of rides from a template named the same date twice — HTTP 400, nothing created
   * (docs/LEDGER_*.md WEB-254).
   */
  RIDE_SERIES_DUPLICATE_DATE,
  // Classified-ad contact relay
  AD_CONTACT_SELF,
  AD_CONTACT_OPTED_OUT,
  AD_CONTACT_RATE_LIMITED,
  AD_CONTACT_DELIVERY_FAILED,
  EMAIL_NOT_SENT,
  // In-app feedback
  FEEDBACK_RATE_LIMITED,
  // Team invitations
  TEAM_INVITE_INVALID,
  TEAM_INVITE_EXPIRED,
  TEAM_INVITE_REVOKED,
  TEAM_INVITE_ALREADY_USED,
  TEAM_INVITE_ALREADY_MEMBER,
  TEAM_INVITE_EMAIL_MISMATCH,
  TEAM_INVITE_SELF,
  TEAM_INVITE_NOT_PENDING,
  TEAM_INVITE_RATE_LIMITED,
  TEAM_INVITE_DELIVERY_FAILED,
  /**
   * Too many team invitation links that lead nowhere tried from one address — HTTP 429 with a
   * Retry-After (docs/LEDGER_*.md API-340).
   */
  TEAM_INVITE_LINK_RATE_LIMITED,
  /** A request to join a team that anyone can join directly — HTTP 409 (docs/LEDGER_*.md API-341). */
  TEAM_JOIN_REQUEST_NOT_NEEDED,
  /** The last request was declined too recently — HTTP 409. */
  TEAM_JOIN_REQUEST_TOO_SOON,
  /** Too many requests to join sent today — HTTP 429 with a Retry-After. */
  TEAM_JOIN_REQUEST_RATE_LIMITED,
  /** The request no longer awaits an answer — HTTP 409. */
  TEAM_JOIN_REQUEST_CLOSED,
  // Team webhook
  /** Not an https URL, or one that points at a private or local address. */
  WEBHOOK_URL_INVALID,
  // Reporting and blocking
  /** A member reported themselves, or their own content. */
  REPORT_SELF,
  /** A member tried to block themselves. */
  BLOCK_SELF,
  /** A text failed the publication filter (see TextFilter). */
  CONTENT_REJECTED,
  // Team tags (docs/LEDGER_*.md API-59)
  /** A tag label is empty once trimmed, or longer than 32 characters. */
  TAG_LABEL_INVALID,
  /** Another tag of the same team and kind already has this label, whatever the case. */
  TAG_LABEL_TAKEN,
  /** The team already has 100 tags of this kind. */
  TAG_LIMIT_REACHED,
  /** A tag id of a content is unknown, of another team, or of another kind of content. */
  TAG_INVALID,
  /** More than 10 tags on one content. */
  TOO_MANY_TAGS,
  // Assets (docs/LEDGER_*.md API-68)
  /**
   * A content cites an asset it cannot take: unknown, of another team, or already attached to
   * another content — one answer for all three, so it reveals nothing of who holds the asset.
   */
  ASSET_NOT_AVAILABLE,
  // Biketeam live migration (docs/plans/2026-09-22-biketeam-live-migration.md)
  /** The signed biketeam request is malformed, forged, or not for this site. */
  BIKETEAM_REQUEST_INVALID,
  /** The signed biketeam request is past its expiry: start again from biketeam. */
  BIKETEAM_REQUEST_EXPIRED,
  /** The request was already redeemed, or confirmed by someone else. */
  BIKETEAM_REQUEST_ALREADY_USED,
  /** The target slug belongs to a Pédalons team that did not come from this biketeam team. */
  BIKETEAM_SLUG_CONFLICT,
  /** This biketeam team was already migrated to another domain of this platform. */
  BIKETEAM_MIGRATED_IN_OTHER_DOMAIN,
  /** The team exists on Pédalons and the caller does not administer it. */
  BIKETEAM_NOT_TEAM_ADMIN,
  /** A migration of this biketeam team is queued or running. */
  BIKETEAM_MIGRATION_RUNNING,
  /** M2M only: unknown grant, or one that does not match the request it is presented with. */
  BIKETEAM_GRANT_INVALID,
  /** M2M only: the grant lapsed before biketeam redeemed it. */
  BIKETEAM_GRANT_EXPIRED,
  /**
   * M2M only: no such job — unknown id, or a request that was never triggered. The only 404 biketeam
   * takes as the job being lost; any other 404 (proxy, restart) is transient.
   */
  BIKETEAM_JOB_NOT_FOUND
}
