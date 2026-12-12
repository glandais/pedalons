package fr.pedalons.service.security;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import jakarta.annotation.Priority;
import jakarta.inject.Inject;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;

/**
 * Refuses an application's or a device's token on the methods carrying {@link MemberSessionOnly}
 * (docs/LEDGER_*.md API-203).
 *
 * <p>A 403, not a 401: the token is good, and Karoo and Garmin take a 401 for « pair again ». After
 * {@link fr.pedalons.service.device.DeviceSessionFilter}, so a revoked token still hears its 401.
 */
@Provider
@MemberSessionOnly
@Priority(Priorities.AUTHORIZATION)
public class MemberSessionFilter implements ContainerRequestFilter {

  // Not PedalonsQueryContext: it would resolve the user here, outside the service's transaction
  // (docs/LEDGER_*.md API-268).
  @Inject CallerSession callerSession;

  @Override
  public void filter(ContainerRequestContext ctx) {
    if (callerSession.isDelegated()) {
      ctx.abortWith(
          Response.status(Response.Status.FORBIDDEN)
              .entity(ErrorResponse.forbidden())
              .type(MediaType.APPLICATION_JSON)
              .build());
    }
  }
}
