package fr.pedalons.infrastructure.imgproxy;

import jakarta.ws.rs.*;
import jakarta.ws.rs.core.Response;
import java.io.InputStream;
import org.eclipse.microprofile.rest.client.inject.RegisterRestClient;

/**
 * imgproxy, through Varnish. Every path is signed: {@code signature} comes from {@link
 * ImgProxySigner}, which rebuilds the path of the template it signs — change both together — and
 * {@code source} from {@link ImgProxySigner#encodeSource}.
 */
@RegisterRestClient(configKey = "imgproxy")
@Path("/")
public interface ImgProxyClient {

  @GET
  @Path("/{signature}/rs:fit:{width}:{height}/{source}")
  Response getImage(
      @HeaderParam("Accept") String accept,
      @PathParam("signature") String signature,
      @PathParam("width") int width,
      @PathParam("height") int height,
      @PathParam("source") String source);

  @GET
  @Path("/{signature}/rs:fit:{width}:{height}/{source}")
  InputStream getImageContent(
      @HeaderParam("Accept") String accept,
      @PathParam("signature") String signature,
      @PathParam("width") int width,
      @PathParam("height") int height,
      @PathParam("source") String source);

  /**
   * The image at {@code source}, decoded and written again as {@code extension} at its full size:
   * without any metadata ({@code sm:1}, {@code kcr:0} — imgproxy keeps the copyright by default),
   * rotated upright ({@code ar:1}). The format is forced by the extension, so no {@code Accept}
   * negotiation applies. docs/LEDGER_*.md API-43.
   */
  @GET
  @Path("/{signature}/sm:1/kcr:0/ar:1/q:90/{source}.{extension}")
  byte[] reencode(
      @PathParam("signature") String signature,
      @PathParam("source") String source,
      @PathParam("extension") String extension);
}
