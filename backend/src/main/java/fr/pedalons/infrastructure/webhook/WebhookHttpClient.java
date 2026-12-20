package fr.pedalons.infrastructure.webhook;

import fr.pedalons.infrastructure.http.PublicAddressGuard;
import io.vertx.core.Future;
import io.vertx.core.Vertx;
import io.vertx.core.buffer.Buffer;
import io.vertx.core.http.HttpClient;
import io.vertx.core.http.HttpClientOptions;
import io.vertx.core.http.HttpMethod;
import io.vertx.core.http.RequestOptions;
import io.vertx.core.net.SocketAddress;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Posts a JSON document to a URL a team administrator typed in — which makes it a server-side
 * request forgery surface, and everything here is about narrowing it.
 *
 * <ul>
 *   <li>{@code https} only;
 *   <li>the host is resolved first, and refused if <em>any</em> of its addresses is loopback,
 *       private, link-local, multicast or unspecified — the metadata endpoints of cloud hosts and
 *       the services on the Docker network alike;
 *   <li>redirects are not followed, so an allowed host cannot bounce the request inward;
 *   <li>short timeouts, and the response body is never read back to the caller.
 * </ul>
 *
 * <p>The address checked is the address called (docs/LEDGER_*.md NOTIF-3): the name is resolved
 * once, and the connection goes to that address, so a name that answers a public address to the
 * check and an internal one a moment later (DNS rebinding) gains nothing. That is why this is a
 * Vert.x client and not {@code java.net.http.HttpClient}, which resolves the name itself: {@code
 * setServer} gives the address to connect to while the URL's host still makes the TLS server name,
 * the certificate check and the {@code Host} header. Connections are not kept: the next post
 * resolves, and checks, again.
 */
@ApplicationScoped
public class WebhookHttpClient {

  private static final Duration TIMEOUT = Duration.ofSeconds(10);

  /** Tests post to a local server; nothing else should ever set this. */
  @ConfigProperty(
      name = "pedalons.notifications.webhook.allow-private-addresses",
      defaultValue = "false")
  boolean allowPrivateAddresses;

  private final HttpClient client;

  @Inject
  public WebhookHttpClient(Vertx vertx) {
    this.client =
        vertx.createHttpClient(new HttpClientOptions().setKeepAlive(false).setVerifyHost(true));
  }

  /** Thrown for a URL that must not be called at all — never retried. */
  public static class ForbiddenTargetException extends Exception {
    public ForbiddenTargetException(String message) {
      super(message);
    }
  }

  /** Posts {@code json} and returns the HTTP status. */
  public int post(URI url, String json)
      throws ForbiddenTargetException, IOException, InterruptedException {
    InetAddress address = checkTarget(url, allowPrivateAddresses, InetAddress::getAllByName);
    boolean ssl = "https".equalsIgnoreCase(url.getScheme());
    int port = url.getPort() != -1 ? url.getPort() : ssl ? 443 : 80;
    RequestOptions options =
        new RequestOptions()
            .setMethod(HttpMethod.POST)
            .setAbsoluteURI(url.toString())
            .setServer(SocketAddress.inetSocketAddress(port, address.getHostAddress()))
            .setFollowRedirects(false)
            .setConnectTimeout(TIMEOUT.toMillis())
            .setIdleTimeout(TIMEOUT.toMillis())
            .putHeader("Content-Type", "application/json")
            .putHeader("User-Agent", "Pedalons-Webhook/1");
    Future<Integer> status =
        client
            .request(options)
            .compose(request ->
                request
                    .send(Buffer.buffer(json, StandardCharsets.UTF_8.name()))
                    .map(response -> {
                      // The status is all that is read: the connection goes with the body unread.
                      request.connection().close();
                      return response.statusCode();
                    }));
    try {
      return status
          .toCompletionStage()
          .toCompletableFuture()
          .get(2 * TIMEOUT.toMillis(), TimeUnit.MILLISECONDS);
    } catch (ExecutionException e) {
      throw new IOException("Webhook call failed: " + e.getCause().getMessage(), e.getCause());
    } catch (TimeoutException e) {
      throw new IOException("Webhook call timed out", e);
    }
  }

  /** The syntactic half of the check; see {@link PublicAddressGuard#isAcceptable}. */
  public static boolean isAcceptable(URI url) {
    return PublicAddressGuard.isAcceptable(url);
  }

  /** The address to connect to, every address of the host having been checked. */
  static InetAddress checkTarget(
      URI url, boolean allowPrivate, PublicAddressGuard.Resolver resolver)
      throws ForbiddenTargetException {
    try {
      return PublicAddressGuard.checkTarget(url, allowPrivate, resolver);
    } catch (PublicAddressGuard.ForbiddenTargetException e) {
      throw new ForbiddenTargetException(e.getMessage());
    }
  }
}
