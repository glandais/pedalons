package fr.pedalons.infrastructure.http;

import io.quarkus.vertx.http.runtime.RouteConstants;
import io.quarkus.vertx.http.runtime.VertxHttpRecorder;
import io.quarkus.vertx.http.runtime.filters.Filters;
import io.quarkus.vertx.http.runtime.security.QuarkusHttpUser;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;

/**
 * Bounds the body an unauthenticated caller can make the backend read (docs/LEDGER_*.md SEC-44).
 *
 * <p>{@code quarkus.http.limits.max-body-size} is sized for the files members upload. Bean
 * validation only sees a body once it is in memory, so on a public endpoint (login, OAuth token,
 * device pairing…) a few anonymous requests of that size, each a single string, would fill the heap
 * every tenant shares. No public endpoint takes more than a few kilobytes.
 *
 * <p>The filter only lowers the limit the body's reader enforces, it refuses nothing itself: the
 * reader answers 413 as soon as it goes past it, with or without a {@code Content-Length}. An
 * endpoint that needs a session therefore still answers 401 whatever the size, which is what the
 * clients refresh their token on.
 */
@ApplicationScoped
public class AnonymousBodyLimitFilter {

  /** Largest body read for a caller with no valid token; a passkey assertion is a few KB. */
  static final long MAX_ANONYMOUS_BODY_BYTES = 128 * 1024;

  /**
   * A filter runs at the order opposite to its priority. After the authentication of Quarkus (-200):
   * the identity must be known, a made-up {@code Authorization} header proves nothing. And after
   * {@link RouteConstants#ROUTE_ORDER_UPLOAD_LIMIT}, which writes the general limit under the same
   * key when the request has no {@code Content-Length}: run earlier, this one would be overwritten
   * and a chunked body would go unbounded.
   */
  private static final int PRIORITY = -(RouteConstants.ROUTE_ORDER_UPLOAD_LIMIT + 1);

  void register(@Observes Filters filters) {
    filters.register(
        rc -> {
          if (isAnonymous(rc)) {
            rc.put(VertxHttpRecorder.MAX_REQUEST_SIZE_KEY, MAX_ANONYMOUS_BODY_BYTES);
          }
          rc.next();
        },
        PRIORITY);
  }

  private static boolean isAnonymous(RoutingContext rc) {
    return !(rc.user() instanceof QuarkusHttpUser user) || user.getSecurityIdentity().isAnonymous();
  }
}
