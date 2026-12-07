package fr.pedalons.service.security;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.service.device.DeviceJwtService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import io.quarkus.security.identity.SecurityIdentity;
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

  @Inject SecurityIdentity identity;

  @Override
  public void filter(ContainerRequestContext ctx) {
    if (DeviceJwtService.isDelegated(identity)) {
      ctx.abortWith(
          Response.status(Response.Status.FORBIDDEN)
              .entity(ErrorResponse.forbidden())
              .type(MediaType.APPLICATION_JSON)
              .build());
    }
  }
}
