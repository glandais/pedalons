package fr.pedalons.service.device;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.service.security.CallerSession;
import jakarta.annotation.Priority;
import jakarta.inject.Inject;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;

/**
 * Refuses an access token once its session is gone (docs/LEDGER_*.md API-65, API-268): a device
 * unpaired from the profile, or a logout, « Déconnecter tous les appareils », a password reset, an
 * expiry. Without it the JWT kept working until it expired, up to 15 minutes.
 *
 * <p>Every token carrying a {@code sid} is checked — the site's too once the OIDC form is on — with
 * one primary-key lookup, shared with the rest of the request through {@link CallerSession}. A legacy
 * site token without {@code sid} is not checked. A 401, not a 403: Karoo and Garmin both take a 401
 * for « pair again » and drop their tokens.
 */
@Provider
@Priority(Priorities.AUTHENTICATION)
public class DeviceSessionFilter implements ContainerRequestFilter {

  @Inject CallerSession callerSession;

  @Override
  public void filter(ContainerRequestContext ctx) {
    if (callerSession.sessionId() != null && callerSession.live().isEmpty()) {
      ctx.abortWith(
          Response.status(Response.Status.UNAUTHORIZED)
              // RFC 6750 §3: what an OIDC client expects from userinfo; devices read the status
              // only.
              .header(HttpHeaders.WWW_AUTHENTICATE, "Bearer error=\"invalid_token\"")
              .entity(ErrorResponse.unauthorized())
              .type(MediaType.APPLICATION_JSON)
              .build());
    }
  }
}
