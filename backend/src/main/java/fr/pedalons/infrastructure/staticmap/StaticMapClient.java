package fr.pedalons.infrastructure.staticmap;

import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

/**
 * The internal {@code static-map} service, which draws a map with tracks as an image (docs/LEDGER_*.md
 * API-238). Its HTTP contract is written in the {@code CLAUDE.md} of
 * https://github.com/glandais/static-map, section « HTTP contract ».
 *
 * <p>Not a {@code @RegisterRestClient}: built by program in {@code MapThumbnailRenderer}, like
 * {@code RouteDetailsGateway}. A status of 400 or more comes out as a {@code
 * WebApplicationException} (the default mapper), a transport error as a {@code
 * ProcessingException}.
 */
@Path("/v1")
public interface StaticMapClient {

  @POST
  @Path("/render")
  @Consumes(MediaType.APPLICATION_JSON)
  @Produces("image/webp")
  Response render(StaticMapRenderRequest request);
}
