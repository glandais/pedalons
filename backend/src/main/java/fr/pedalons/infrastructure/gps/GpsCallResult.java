package fr.pedalons.infrastructure.gps;

import fr.pedalons.enums.GpsServiceType;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/**
 * The outcome of one route call to a GPS service (create, update, delete), with what the caller
 * needs to decide what comes next.
 * docs/LEDGER_*.md API-120.
 */
public sealed interface GpsCallResult {

  /** Done. {@code externalId}: the service's id of the route, when it returned one. */
  record Ok(@Nullable String externalId) implements GpsCallResult {}

  /** 404 or 410: the route is not (or no longer) at the service — the user deleted it there. */
  record NotFound() implements GpsCallResult {}

  /** 401: the token is refused. Worth one refresh, then a reconnection. */
  record Unauthorized() implements GpsCallResult {}

  /** 412 (Garmin): the user withdrew the course permission. Only a reconnection fixes it. */
  record PermissionRevoked() implements GpsCallResult {}

  /** 429: no call to this service for this user before {@code retryAt}. */
  record RateLimited(Instant retryAt) implements GpsCallResult {}

  /**
   * Anything else.
   *
   * @param status the HTTP status, 0 when no response came (network, unreadable GPX)
   */
  record Failed(int status, String message) implements GpsCallResult {}

  /**
   * Hammerhead refuses with a 403 an update whose track is the one already there, even only to
   * rename it (observed on 2026-12-09, undocumented): the route has to be deleted and created again
   * to take the new name. Any other 403 there is taken the same way, a copy being left on an account
   * the connection no longer reaches (deleting it fails) rather than nothing being sent.
   * docs/LEDGER_*.md API-262.
   */
  static boolean refusesUnchangedUpdate(GpsServiceType serviceType, GpsCallResult result) {
    return serviceType == GpsServiceType.HAMMERHEAD
        && result instanceof Failed failed
        && failed.status() == 403;
  }

  /** When a 429 carries no usable {@code Retry-After}. */
  Duration DEFAULT_RATE_LIMIT_PAUSE = Duration.ofMinutes(15);

  /** The result of a response that is not a 2xx. */
  static GpsCallResult ofFailure(HttpResponse<?> response) {
    int status = response.statusCode();
    return switch (status) {
      case 401 -> new Unauthorized();
      case 404, 410 -> new NotFound();
      case 412 -> new PermissionRevoked();
      case 429 -> new RateLimited(retryAt(response.headers().firstValue("Retry-After")));
      default -> new Failed(status, "HTTP " + status);
    };
  }

  /** {@code Retry-After} in seconds; an HTTP date or nothing falls back on the default pause. */
  static Instant retryAt(Optional<String> retryAfter) {
    Instant now = Instant.now();
    if (retryAfter.isPresent()) {
      try {
        long seconds = Long.parseLong(retryAfter.get().trim());
        if (seconds > 0) {
          return now.plusSeconds(seconds);
        }
      } catch (NumberFormatException e) {
        // An HTTP date: rare enough not to parse.
      }
    }
    return now.plus(DEFAULT_RATE_LIMIT_PAUSE);
  }

  static boolean isSuccess(HttpResponse<?> response) {
    return response.statusCode() >= 200 && response.statusCode() < 300;
  }
}
