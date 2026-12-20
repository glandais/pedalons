package fr.pedalons.infrastructure.oauth;

import fr.pedalons.infrastructure.http.PublicAddressGuard;
import fr.pedalons.infrastructure.http.PublicAddressGuard.ForbiddenTargetException;
import io.vertx.core.Future;
import io.vertx.core.Promise;
import io.vertx.core.Vertx;
import io.vertx.core.buffer.Buffer;
import io.vertx.core.http.HttpClient;
import io.vertx.core.http.HttpClientOptions;
import io.vertx.core.http.HttpClientRequest;
import io.vertx.core.http.HttpClientResponse;
import io.vertx.core.http.HttpConnection;
import io.vertx.core.http.HttpMethod;
import io.vertx.core.http.RequestOptions;
import io.vertx.core.net.SocketAddress;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Reads the metadata document a {@code client_id} points to (docs/LEDGER_*.md API-306), which makes
 * it a server-side request forgery surface, everything here being about narrowing it: the host is
 * resolved once and every address checked ({@link PublicAddressGuard}), the address checked is the
 * address called (the URL's host still makes the TLS server name, the certificate check and the
 * {@code Host} header), no redirect is followed, a status 200 with a JSON content type and no
 * content encoding is the only answer taken, the body is cut off beyond 8 KiB, and there is one try,
 * never a retry. The request carries no cookie and no credential.
 */
@ApplicationScoped
public class ClientMetadataHttpClient {

  public static final int MAX_BODY_BYTES = 8 * 1024;

  private static final long CONNECT_TIMEOUT_MS = 2_000;
  private static final long IDLE_TIMEOUT_MS = 3_000;
  private static final long TOTAL_TIMEOUT_MS = 4_000;

  /** Tests read from a local server; nothing else should ever set this. */
  @ConfigProperty(
      name = "pedalons.oauth.client-metadata.allow-private-addresses",
      defaultValue = "false")
  boolean allowPrivateAddresses;

  private final HttpClient client;

  @Inject
  public ClientMetadataHttpClient(Vertx vertx) {
    // No compression is asked for, and none is accepted below.
    this.client =
        vertx.createHttpClient(new HttpClientOptions().setKeepAlive(false).setVerifyHost(true));
  }

  /** The body of the document at {@code url}, or an exception: a forbidden target or any failure. */
  public String fetch(URI url) throws ForbiddenTargetException, IOException {
    InetAddress address =
        PublicAddressGuard.checkTarget(url, allowPrivateAddresses, InetAddress::getAllByName);
    boolean ssl = "https".equalsIgnoreCase(url.getScheme());
    int port = url.getPort() != -1 ? url.getPort() : ssl ? 443 : 80;
    RequestOptions options =
        new RequestOptions()
            .setMethod(HttpMethod.GET)
            .setAbsoluteURI(url.toString())
            .setServer(SocketAddress.inetSocketAddress(port, address.getHostAddress()))
            .setFollowRedirects(false)
            .setConnectTimeout(CONNECT_TIMEOUT_MS)
            .setIdleTimeout(IDLE_TIMEOUT_MS)
            .putHeader("Accept", "application/json")
            .putHeader("User-Agent", "Pedalons-OAuth/1");
    AtomicReference<HttpClientRequest> sent = new AtomicReference<>();
    Future<String> body =
        client
            .request(options)
            .compose(request -> {
              sent.set(request);
              return request
                  .send()
                  .compose(response -> read(request.connection()::close, response));
            });
    try {
      return body.toCompletionStage()
          .toCompletableFuture()
          .get(TOTAL_TIMEOUT_MS, TimeUnit.MILLISECONDS);
    } catch (ExecutionException e) {
      throw new IOException(
          "Client metadata read failed: " + e.getCause().getMessage(), e.getCause());
    } catch (TimeoutException e) {
      abandon(sent);
      throw new IOException("Client metadata read timed out", e);
    } catch (InterruptedException e) {
      abandon(sent);
      Thread.currentThread().interrupt();
      throw new IOException("Client metadata read interrupted", e);
    }
  }

  /** The caller gave up: the request is reset, so a server that trickles bytes loses its socket. */
  private static void abandon(AtomicReference<HttpClientRequest> sent) {
    HttpClientRequest request = sent.get();
    if (request != null) {
      request.reset();
      HttpConnection connection = request.connection();
      if (connection != null) {
        connection.close();
      }
    }
  }

  private static Future<String> read(Runnable close, HttpClientResponse response) {
    Promise<String> promise = Promise.promise();
    String contentType = response.getHeader("Content-Type");
    String encoding = response.getHeader("Content-Encoding");
    if (response.statusCode() != 200) {
      close.run();
      return Future.failedFuture("Status " + response.statusCode());
    }
    if (contentType == null || !isJson(contentType)) {
      close.run();
      return Future.failedFuture("Not JSON");
    }
    if (encoding != null && !encoding.isBlank() && !encoding.trim().equalsIgnoreCase("identity")) {
      close.run();
      return Future.failedFuture("Content-Encoding " + encoding);
    }
    Buffer received = Buffer.buffer();
    response.handler(chunk -> {
      received.appendBuffer(chunk);
      if (received.length() > MAX_BODY_BYTES) {
        close.run();
        promise.tryFail("Document too large");
      }
    });
    response.endHandler(v -> promise.tryComplete(received.toString(StandardCharsets.UTF_8)));
    response.exceptionHandler(promise::tryFail);
    return promise.future();
  }

  private static boolean isJson(String contentType) {
    String type = contentType.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
    return type.equals("application/json");
  }
}
