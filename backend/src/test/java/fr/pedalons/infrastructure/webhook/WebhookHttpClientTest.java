package fr.pedalons.infrastructure.webhook;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.sun.net.httpserver.HttpServer;
import fr.pedalons.infrastructure.webhook.WebhookHttpClient.ForbiddenTargetException;
import io.vertx.core.Vertx;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The address a webhook is checked against is the one it is sent to (docs/LEDGER_*.md NOTIF-3). */
class WebhookHttpClientTest {

  private static final URI HOOK = URI.create("https://hooks.example.org/x");

  private Vertx vertx;
  private HttpServer server;

  @BeforeEach
  void setUp() throws IOException {
    vertx = Vertx.vertx();
    server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    server.start();
  }

  @AfterEach
  void tearDown() {
    server.stop(0);
    vertx.close().toCompletionStage().toCompletableFuture().join();
  }

  private static InetAddress ip(String literal) {
    try {
      return InetAddress.getByName(literal);
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void theNameIsResolvedOnce_andTheCheckedAddressIsTheOneReturned() throws Exception {
    AtomicInteger calls = new AtomicInteger();
    // A rebinding name: public to the first question, internal to any other.
    InetAddress address =
        WebhookHttpClient.checkTarget(
            HOOK,
            false,
            host ->
                new InetAddress[] {
                  calls.getAndIncrement() == 0 ? ip("93.184.216.34") : ip("127.0.0.1")
                });

    assertEquals("93.184.216.34", address.getHostAddress());
    assertEquals(1, calls.get());
  }

  @Test
  void oneInternalAddressAmongSeveral_isRefused() {
    assertThrows(
        ForbiddenTargetException.class,
        () ->
            WebhookHttpClient.checkTarget(
                HOOK,
                false,
                host -> new InetAddress[] {ip("93.184.216.34"), ip("169.254.169.254")}));
  }

  @Test
  void post_sendsTheBodyWithTheHostOfTheUrl_andFollowsNoRedirect() throws Exception {
    AtomicReference<String> body = new AtomicReference<>();
    AtomicReference<String> host = new AtomicReference<>();
    AtomicInteger followed = new AtomicInteger();
    server.createContext(
        "/hook",
        exchange -> {
          body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
          host.set(exchange.getRequestHeaders().getFirst("Host"));
          exchange.getResponseHeaders().add("Location", "/elsewhere");
          exchange.sendResponseHeaders(302, -1);
          exchange.close();
        });
    server.createContext(
        "/elsewhere",
        exchange -> {
          followed.incrementAndGet();
          exchange.sendResponseHeaders(200, -1);
          exchange.close();
        });
    WebhookHttpClient client = new WebhookHttpClient(vertx);
    client.allowPrivateAddresses = true;
    int port = server.getAddress().getPort();

    int status =
        client.post(URI.create("http://localhost:" + port + "/hook?a=b"), "{\"text\":\"été\"}");

    assertEquals(302, status);
    assertEquals("{\"text\":\"été\"}", body.get());
    assertEquals("localhost:" + port, host.get());
    assertEquals(0, followed.get());
  }
}
