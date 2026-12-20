package fr.pedalons.infrastructure.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpServer;
import fr.pedalons.infrastructure.http.PublicAddressGuard.ForbiddenTargetException;
import io.vertx.core.Vertx;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.zip.GZIPOutputStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** What is read from a client's document, and what is not (docs/LEDGER_*.md API-306). */
class ClientMetadataHttpClientTest {

  private Vertx vertx;
  private HttpServer server;
  private ClientMetadataHttpClient client;

  @BeforeEach
  void setUp() throws IOException {
    vertx = Vertx.vertx();
    server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    server.start();
    client = new ClientMetadataHttpClient(vertx);
    client.allowPrivateAddresses = true;
  }

  @AfterEach
  void tearDown() {
    server.stop(0);
    vertx.close().toCompletionStage().toCompletableFuture().join();
  }

  private URI url(String path) {
    return URI.create("http://127.0.0.1:" + server.getAddress().getPort() + path);
  }

  private void serve(String path, int status, String contentType, byte[] body, String encoding) {
    server.createContext(
        path,
        exchange -> {
          if (contentType != null) {
            exchange.getResponseHeaders().add("Content-Type", contentType);
          }
          if (encoding != null) {
            exchange.getResponseHeaders().add("Content-Encoding", encoding);
          }
          exchange.sendResponseHeaders(status, body.length == 0 ? -1 : body.length);
          if (body.length > 0) {
            try (OutputStream out = exchange.getResponseBody()) {
              out.write(body);
            }
          }
          exchange.close();
        });
  }

  private static byte[] bytes(String s) {
    return s.getBytes(StandardCharsets.UTF_8);
  }

  @Test
  void aJsonDocument_isRead() throws Exception {
    serve("/ok", 200, "application/json; charset=utf-8", bytes("{\"a\":1}"), null);
    assertEquals("{\"a\":1}", client.fetch(url("/ok")));
  }

  @Test
  void aRedirect_isNotFollowed() {
    AtomicInteger followed = new AtomicInteger();
    server.createContext(
        "/redirect",
        exchange -> {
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
    assertThrows(IOException.class, () -> client.fetch(url("/redirect")));
    assertEquals(0, followed.get());
  }

  @Test
  void aBodyBeyondEightKiB_isRefused() {
    serve("/big", 200, "application/json", bytes("{\"a\":\"" + "x".repeat(9000) + "\"}"), null);
    assertThrows(IOException.class, () -> client.fetch(url("/big")));
  }

  @Test
  void aSlowServer_isGivenUpOn() {
    server.createContext(
        "/slow",
        exchange -> {
          try {
            Thread.sleep(6_000);
          } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
          }
          exchange.close();
        });
    assertThrows(IOException.class, () -> client.fetch(url("/slow")));
  }

  @Test
  void aServerTricklingBytes_losesItsConnectionWhenTheCallerGivesUp() throws Exception {
    java.util.concurrent.CountDownLatch closed = new java.util.concurrent.CountDownLatch(1);
    server.createContext(
        "/drip",
        exchange -> {
          exchange.getResponseHeaders().add("Content-Type", "application/json");
          exchange.sendResponseHeaders(200, 1_000_000);
          try (OutputStream out = exchange.getResponseBody()) {
            // A byte every 500 ms never trips the 3 s idle timeout; only the total one ends it.
            for (int i = 0; i < 60; i++) {
              out.write(' ');
              out.flush();
              Thread.sleep(500);
            }
          } catch (IOException | InterruptedException e) {
            closed.countDown();
          }
        });
    assertThrows(IOException.class, () -> client.fetch(url("/drip")));
    assertTrue(
        closed.await(6, java.util.concurrent.TimeUnit.SECONDS), "the connection stayed open");
  }

  @Test
  void html_isRefused() {
    serve("/html", 200, "text/html", bytes("<html></html>"), null);
    assertThrows(IOException.class, () -> client.fetch(url("/html")));
  }

  @Test
  void aCompressedBody_isRefused() throws Exception {
    ByteArrayOutputStream gz = new ByteArrayOutputStream();
    try (GZIPOutputStream out = new GZIPOutputStream(gz)) {
      out.write(bytes("{\"a\":1}"));
    }
    serve("/gzip", 200, "application/json", gz.toByteArray(), "gzip");
    assertThrows(IOException.class, () -> client.fetch(url("/gzip")));
  }

  @Test
  void aServerError_isRefused() {
    serve("/error", 500, "application/json", bytes("{}"), null);
    assertThrows(IOException.class, () -> client.fetch(url("/error")));
  }

  @Test
  void aPrivateAddress_isNeverCalled_unlessAllowed() {
    client.allowPrivateAddresses = false;
    assertThrows(ForbiddenTargetException.class, () -> client.fetch(url("/ok")));
  }
}
