package fr.pedalons.util;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

/**
 * Stands between the application and the static-map container, and keeps its answers: the same
 * request always draws the same picture, and the tests import the same few tracks over and over, for
 * a tenth of a second or two a render. Failures are not kept. Unbounded: the whole suite keeps 56
 * answers, under 3 MB (December 2026).
 */
final class StaticMapCache {

  private static final List<String> HEADERS =
      List.of("Content-Type", "X-Extent-Width", "X-Extent-Height");

  /** Not the {@link HttpResponse}, which holds on to its request, hence to the whole track. */
  private record Answer(int status, Map<String, String> headers, byte[] body) {}

  private final String target;
  private final HttpClient client =
      HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  private final Map<String, Answer> answers = new ConcurrentHashMap<>();

  private StaticMapCache(String target) {
    this.target = target;
  }

  /** Starts the cache, for the life of the JVM, and returns its URL. */
  static String inFrontOf(String target) {
    // Otherwise the last packet of an answer waits 40 ms for the ACK of the one before
    System.setProperty("sun.net.httpserver.nodelay", "true");
    try {
      HttpServer server =
          HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
      server.createContext("/", new StaticMapCache(target)::handle);
      server.setExecutor(
          Executors.newCachedThreadPool(
              Thread.ofPlatform().daemon().name("static-map-cache-", 0).factory()));
      server.start();
      return "http://localhost:" + server.getAddress().getPort();
    } catch (IOException e) {
      throw new IllegalStateException("Cannot start the static-map cache", e);
    }
  }

  private void handle(HttpExchange exchange) throws IOException {
    try (exchange) {
      byte[] body = exchange.getRequestBody().readAllBytes();
      Answer answer = answer(exchange, body);
      answer.headers().forEach(exchange.getResponseHeaders()::set);
      int length = answer.body.length;
      exchange.sendResponseHeaders(answer.status, length == 0 ? -1 : length);
      if (length > 0) {
        exchange.getResponseBody().write(answer.body);
      }
    }
  }

  private Answer answer(HttpExchange exchange, byte[] body) throws IOException {
    // Its hash, not the request: a track can be longer than its picture
    String key = exchange.getRequestMethod() + " " + exchange.getRequestURI() + " " + sha256(body);
    Answer kept = answers.get(key);
    if (kept != null) {
      return kept;
    }
    String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
    HttpRequest request =
        HttpRequest.newBuilder(URI.create(target + exchange.getRequestURI()))
            .method(exchange.getRequestMethod(), BodyPublishers.ofByteArray(body))
            .header("Content-Type", Objects.requireNonNullElse(contentType, "application/json"))
            .build();
    HttpResponse<byte[]> response;
    try {
      response = client.send(request, BodyHandlers.ofByteArray());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IOException(e);
    }
    Map<String, String> headers = new HashMap<>();
    for (String header : HEADERS) {
      response.headers().firstValue(header).ifPresent(value -> headers.put(header, value));
    }
    Answer answer = new Answer(response.statusCode(), headers, response.body());
    if (answer.status == 200) {
      answers.put(key, answer);
    }
    return answer;
  }

  private static String sha256(byte[] body) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(body));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
