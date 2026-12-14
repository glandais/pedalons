package fr.pedalons.api.gps;

import fr.pedalons.service.gps.GarminWebhookService;
import fr.pedalons.service.security.annotation.NoScopeRequired;
import jakarta.annotation.security.PermitAll;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.jspecify.annotations.Nullable;

/**
 * Where Garmin posts its deregistration and permission change notices (docs/LEDGER_*.md API-252):
 * one URL for both, set in Garmin's developer portal. Anonymous, see {@link GarminWebhookService}
 * for why that is safe, and hidden from the contract: no client of ours calls it.
 */
@Path("/api/gps/webhooks/garmin")
@PermitAll
public class GarminWebhookResource {

  @Inject GarminWebhookService webhookService;

  /** 200 whoever the notice is about: Garmin repeats what is answered otherwise. */
  @POST
  @NoScopeRequired
  @Consumes(MediaType.APPLICATION_JSON)
  @Operation(hidden = true)
  public Response receiveGarminNotice(@Nullable String body) {
    webhookService.receive(body);
    return Response.ok().build();
  }
}
