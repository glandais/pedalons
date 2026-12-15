package fr.pedalons.infrastructure.github;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import io.quarkus.rest.client.reactive.QuarkusRestClientBuilder;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * A GitHub issues API on the loopback, for the tests (docs/LEDGER_*.md ISSUE-5): the four calls of
 * {@link GitHubRestClient}, issue numbers from 1, every request kept with its headers and JSON. No
 * call can leave for {@code api.github.com} and no real token exists: {@link #client} builds a real
 * {@link GitHubIssueClient} aimed here, with {@value #TOKEN}.
 */
public final class FakeGitHub implements AutoCloseable {

  public static final String REPOSITORY = "pedalons/feedback-test";
  public static final String TOKEN = "fake-token-for-tests";

  private static final Pattern ISSUES =
      Pattern.compile("/repos/([^/]+)/([^/]+)/issues(?:/(\\d+))?");
  private static final Pattern COMMENTS =
      Pattern.compile("/repos/([^/]+)/([^/]+)/issues/(\\d+)/comments");

  /** One request as it reached the server. */
  public record Request(
      String method, String path, Map<String, List<String>> headers, @Nullable JsonNode json) {

    public @Nullable String header(String name) {
      for (Map.Entry<String, List<String>> e : headers.entrySet()) {
        if (e.getKey().equalsIgnoreCase(name) && !e.getValue().isEmpty()) {
          return e.getValue().getFirst();
        }
      }
      return null;
    }
  }

  /** An issue as GitHub would hold it. */
  public static final class FakeIssue {
    public final int number;
    public final String title;
    public final String body;
    public final List<String> labels;
    public final List<String> comments = new CopyOnWriteArrayList<>();
    public volatile boolean closed;
    public volatile @Nullable Instant closedAt;

    FakeIssue(int number, String title, String body, List<String> labels) {
      this.number = number;
      this.title = title;
      this.body = body;
      this.labels = List.copyOf(labels);
    }
  }

  private final ObjectMapper json = new JsonMapper();
  private final HttpServer server;
  private final List<Request> requests = new CopyOnWriteArrayList<>();
  private final Map<Integer, FakeIssue> issues = new ConcurrentHashMap<>();
  private int nextNumber = 1;
  private int failStatus;
  private int failRemaining;

  public FakeGitHub() throws IOException {
    server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    server.createContext("/", this::handle);
    server.start();
  }

  public URI uri() {
    return URI.create("http://127.0.0.1:" + server.getAddress().getPort());
  }

  /** A real client, configured on {@link #REPOSITORY} and {@link #TOKEN}, talking to this server. */
  public GitHubIssueClient client(ObjectMapper objectMapper) {
    GitHubIssueClient client = new GitHubIssueClient();
    client.repository = Optional.of(REPOSITORY);
    client.token = Optional.of(TOKEN);
    client.objectMapper = objectMapper;
    client.github =
        QuarkusRestClientBuilder.newBuilder().baseUri(uri()).build(GitHubRestClient.class);
    client.init();
    return client;
  }

  /** The next {@code count} requests answer {@code status}, whatever they ask. */
  public synchronized void failNext(int status, int count) {
    failStatus = status;
    failRemaining = count;
  }

  /** Closes an issue, as a maintainer would. */
  public void close(int number, Instant at) {
    FakeIssue issue = issues.get(number);
    issue.closed = true;
    issue.closedAt = at;
  }

  public List<Request> requests() {
    return List.copyOf(requests);
  }

  /** Issues in the order they were opened. */
  public List<FakeIssue> issues() {
    List<FakeIssue> all = new ArrayList<>(issues.values());
    all.sort((a, b) -> Integer.compare(a.number, b.number));
    return all;
  }

  public FakeIssue issue(int number) {
    return issues.get(number);
  }

  @Override
  public void close() {
    server.stop(0);
  }

  // ------------------------------------------------------------------ the server

  private void handle(HttpExchange exchange) throws IOException {
    try (exchange) {
      String method = exchange.getRequestMethod();
      String path = exchange.getRequestURI().getPath();
      byte[] raw = exchange.getRequestBody().readAllBytes();
      @Nullable JsonNode body = raw.length == 0 ? null : json.readTree(raw);
      requests.add(new Request(method, path, Map.copyOf(exchange.getRequestHeaders()), body));

      Integer failure = takeFailure();
      if (failure != null) {
        send(exchange, failure, "{\"message\":\"fake failure\"}");
        return;
      }
      Matcher comments = COMMENTS.matcher(path);
      Matcher issuesPath = ISSUES.matcher(path);
      if (comments.matches() && method.equals("POST")) {
        FakeIssue issue = issues.get(Integer.parseInt(comments.group(3)));
        if (issue == null) {
          send(exchange, 404, "{\"message\":\"Not Found\"}");
          return;
        }
        issue.comments.add(body == null ? "" : body.path("body").asString());
        send(exchange, 201, "{\"id\":" + issue.comments.size() + "}");
      } else if (issuesPath.matches() && issuesPath.group(3) == null && method.equals("POST")) {
        FakeIssue issue = open(body);
        send(exchange, 201, render(issue));
      } else if (issuesPath.matches() && issuesPath.group(3) != null) {
        FakeIssue issue = issues.get(Integer.parseInt(issuesPath.group(3)));
        if (issue == null) {
          send(exchange, 404, "{\"message\":\"Not Found\"}");
          return;
        }
        if (method.equals("PATCH")
            && body != null
            && "open".equals(body.path("state").asString())) {
          issue.closed = false;
          issue.closedAt = null;
        }
        send(exchange, 200, render(issue));
      } else {
        send(exchange, 404, "{\"message\":\"Not Found\"}");
      }
    }
  }

  private synchronized @Nullable Integer takeFailure() {
    if (failRemaining <= 0) {
      return null;
    }
    failRemaining--;
    return failStatus;
  }

  private synchronized FakeIssue open(@Nullable JsonNode body) {
    List<String> labels = new ArrayList<>();
    if (body != null) {
      body.path("labels").forEach(l -> labels.add(l.asString()));
    }
    FakeIssue issue =
        new FakeIssue(
            nextNumber++,
            body == null ? "" : body.path("title").asString(),
            body == null ? "" : body.path("body").asString(),
            labels);
    issues.put(issue.number, issue);
    return issue;
  }

  private String render(FakeIssue issue) {
    ObjectNode node = json.createObjectNode();
    node.put("number", issue.number);
    node.put("title", issue.title);
    node.put("state", issue.closed ? "closed" : "open");
    Instant closedAt = issue.closedAt;
    if (closedAt == null) {
      node.putNull("closed_at");
    } else {
      node.put("closed_at", closedAt.toString());
    }
    return json.writeValueAsString(node);
  }

  private static void send(HttpExchange exchange, int status, String body) throws IOException {
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    exchange.getResponseHeaders().add("Content-Type", "application/vnd.github+json");
    exchange.sendResponseHeaders(status, bytes.length);
    try (OutputStream out = exchange.getResponseBody()) {
      out.write(bytes);
    }
  }
}
