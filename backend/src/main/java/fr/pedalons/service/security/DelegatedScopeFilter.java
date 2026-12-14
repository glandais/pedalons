package fr.pedalons.service.security;

import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.security.annotation.Admin;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.Priority;
import jakarta.inject.Inject;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.container.ResourceInfo;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;
import java.lang.reflect.Method;
import java.util.Optional;
import java.util.Set;
import org.jboss.logging.Logger;

/**
 * Refuses an application's token the operations its scopes do not cover (docs/LEDGER_*.md API-270).
 *
 * <p>Global, with no name binding, so that it is closed by default: a method that declares nothing
 * is refused to an application ({@code ArchitectureTest} makes that case unreachable). It reads the
 * sessions an application opened through OAuth only — the site, the app, an alias, a Karoo or a
 * Garmin are never asked — and the scopes of the session row, never of the token. One membership
 * test, no query: {@link CallerSession#oauthScopes()} reads the session {@code DeviceSessionFilter}
 * already resolved.
 *
 * <p>The hierarchy of the scopes is applied when they are granted (the set the session holds is
 * closed), so the check here is plain containment.
 *
 * <p>After {@code MainSiteFilter} and {@link MemberSessionFilter}, so that their 403 keep their
 * own codes, and after {@code DeviceSessionFilter}, so that a revoked session still hears its 401.
 */
@Provider
@Priority(Priorities.AUTHORIZATION + 10)
public class DelegatedScopeFilter implements ContainerRequestFilter {

  private static final Logger LOG = Logger.getLogger(DelegatedScopeFilter.class);

  /** The resources a Karoo or a Garmin calls: {@code /api/device/**}. */
  private static final String DEVICE_PACKAGE = "fr.pedalons.api.device";

  @Inject CallerSession callerSession;

  @Context ResourceInfo resourceInfo;

  @Override
  public void filter(ContainerRequestContext ctx) {
    Optional<Set<OAuthScope>> granted = callerSession.oauthScopes();
    boolean device = granted.isEmpty() && callerSession.isDevice();
    if (granted.isEmpty() && !device) {
      return; // the site, the app, an alias, an anonymous caller: nothing to check
    }
    Method method = resourceInfo.getResourceMethod();
    if (method == null) {
      return; // no resource matched (404, OPTIONS)
    }
    if (device) {
      // A Karoo or a Garmin holds no scope: it is kept to the device operations and to what asks
      // for none (its own logout). A 403, never a 401, which a device takes for « pair again »
      // (docs/LEDGER_*.md SEC-62).
      if (!method.isAnnotationPresent(MemberSessionOnly.class)
          && !method.isAnnotationPresent(Admin.class)
          && !method.isAnnotationPresent(NoScopeRequired.class)
          && !DEVICE_PACKAGE.equals(method.getDeclaringClass().getPackageName())) {
        ctx.abortWith(
            Response.status(Response.Status.FORBIDDEN)
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .entity(ErrorResponse.forbidden())
                .type(MediaType.APPLICATION_JSON)
                .build());
      }
      return;
    }
    if (method.isAnnotationPresent(MemberSessionOnly.class)) {
      return; // MemberSessionFilter answers
    }
    // On the method only: AdminInterceptor reads ctx.getMethod().getAnnotation(Admin.class), so an
    // @Admin on a class binds the interceptor and checks nothing.
    if (method.isAnnotationPresent(Admin.class)) {
      return; // AdminInterceptor refuses
    }
    if (method.isAnnotationPresent(NoScopeRequired.class)) {
      return;
    }
    RequiresScope required = method.getAnnotation(RequiresScope.class);
    if (required == null) {
      LOG.errorf(
          "No scope declared on %s#%s: refused to an application",
          method.getDeclaringClass().getSimpleName(), method.getName());
      ctx.abortWith(insufficientScope(Set.of()));
      return;
    }
    Set<OAuthScope> needed = Set.of(required.value());
    if (!granted.get().containsAll(needed)) {
      ctx.abortWith(insufficientScope(needed));
    }
  }

  /** RFC 6750 §3.1: 403 with the scopes the operation needs; the attribute is left out if none. */
  static Response insufficientScope(Set<OAuthScope> needed) {
    String challenge = "Bearer error=\"insufficient_scope\"";
    if (!needed.isEmpty()) {
      challenge += ", scope=\"" + OAuthScope.format(needed) + "\"";
    }
    return Response.status(Response.Status.FORBIDDEN)
        .header(HttpHeaders.WWW_AUTHENTICATE, challenge)
        .header(HttpHeaders.CACHE_CONTROL, "no-store")
        .entity(new ErrorResponse(ErrorCode.INSUFFICIENT_SCOPE))
        .type(MediaType.APPLICATION_JSON)
        .build();
  }
}
