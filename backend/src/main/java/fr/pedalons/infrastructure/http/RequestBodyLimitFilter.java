package fr.pedalons.infrastructure.http;

import io.quarkus.vertx.http.runtime.RouteConstants;
import io.quarkus.vertx.http.runtime.VertxHttpRecorder;
import io.quarkus.vertx.http.runtime.filters.Filters;
import io.quarkus.vertx.http.runtime.security.QuarkusHttpUser;
import io.vertx.core.http.HttpHeaders;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import org.jspecify.annotations.Nullable;

/**
 * Bounds the body a request can make the backend read into memory (docs/LEDGER_*.md SEC-44).
 *
 * <p>{@code quarkus.http.limits.max-body-size} is sized for the files members upload, which go to
 * disk. Bean validation only sees a JSON body once it is an object graph, many times larger than
 * its bytes, so a body of that size would fill the heap every tenant shares. Hence two lower
 * limits:
 *
 * <ul>
 *   <li>{@link #MAX_SMALL_BODY_BYTES} for a caller with no valid token, whatever the body, and for
 *       {@code /api/auth/}, whoever calls: a passkey is read there as an untyped map, and an
 *       account is free to create;
 *   <li>{@link #MAX_JSON_BODY_BYTES} for everything else that is not multipart. The JSON part of a
 *       multipart body has the same limit, through {@code
 *       quarkus.http.limits.max-form-attribute-size}.
 * </ul>
 *
 * <p>The filter only lowers the limit the body's reader enforces, it refuses nothing itself: the
 * reader answers 413 as soon as it goes past it, with or without a {@code Content-Length}. An
 * endpoint that needs a session therefore still answers 401 whatever the size, which is what the
 * clients refresh their token on.
 */
@ApplicationScoped
public class RequestBodyLimitFilter {

  /** No public endpoint takes more than a few kilobytes; a passkey assertion is a few KB. */
  static final long MAX_SMALL_BODY_BYTES = 128 * 1024;

  /**
   * The largest legitimate JSON is a route of {@code GpxLimits.MAX_PLANNER_POINTS} points with all
   * their decimals, about 5.5 MB, and its waypoints and description. Keep {@code
   * quarkus.http.limits.max-form-attribute-size} equal.
   */
  static final long MAX_JSON_BODY_BYTES = 8 * 1024 * 1024;

  private static final String AUTH_PATH = "/api/auth/";

  private static final String MULTIPART = "multipart/form-data";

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
          if (isAnonymous(rc) || rc.normalizedPath().startsWith(AUTH_PATH)) {
            rc.put(VertxHttpRecorder.MAX_REQUEST_SIZE_KEY, MAX_SMALL_BODY_BYTES);
          } else if (!isMultipart(rc.request().getHeader(HttpHeaders.CONTENT_TYPE))) {
            rc.put(VertxHttpRecorder.MAX_REQUEST_SIZE_KEY, MAX_JSON_BODY_BYTES);
          }
          rc.next();
        },
        PRIORITY);
  }

  private static boolean isAnonymous(RoutingContext rc) {
    return !(rc.user() instanceof QuarkusHttpUser user) || user.getSecurityIdentity().isAnonymous();
  }

  private static boolean isMultipart(@Nullable String contentType) {
    return contentType != null
        && contentType.stripLeading().regionMatches(true, 0, MULTIPART, 0, MULTIPART.length());
  }
}
