package fr.pedalons.service.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.dto.error.ErrorCode;
import java.io.IOException;
import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The shape of a client_id, the judgement of its document, the cache and the rate limit (API-306). */
class ClientMetadataDocumentsTest {

  private static final String ID = "https://client.example.org/oauth/client.json";

  private final Map<String, String> bodies = new HashMap<>();
  private final AtomicInteger fetches = new AtomicInteger();
  private final AtomicReference<Instant> now =
      new AtomicReference<>(Instant.parse("2026-12-20T10:00:00Z"));
  private ClientMetadataDocuments documents;

  private final Clock clock =
      new Clock() {
        @Override
        public java.time.ZoneId getZone() {
          return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
          return this;
        }

        @Override
        public Instant instant() {
          return now.get();
        }
      };

  @BeforeEach
  void setUp() {
    documents = build(10, 200);
  }

  private ClientMetadataDocuments build(int perUser, int global) {
    return build(perUser, 1000, global);
  }

  private ClientMetadataDocuments build(int perUser, int perDomain, int global) {
    return ClientMetadataDocuments.of(
        url -> {
          fetches.incrementAndGet();
          String body = bodies.get(url.toString());
          if (body == null) {
            throw new IOException("404");
          }
          return body;
        },
        () -> Set.of("www.example-site.test", "alias.example-site.test"),
        List.of("pedalons.fr"),
        perUser,
        perDomain,
        global,
        10,
        clock);
  }

  private static String doc(String id, String extra) {
    return "{\"client_id\":\""
        + id
        + "\",\"redirect_uris\":[\"https://client.example.org/cb\"]"
        + (extra.isEmpty() ? "" : "," + extra)
        + "}";
  }

  private ErrorCode invalidCode(String id) {
    return assertThrows(BadRequestException.class, () -> documents.resolve(id, 1L, 1L))
        .getErrorCode();
  }

  // --- The form of the client_id ---

  @Test
  void parseClientId_acceptsAPlainHttpsUrlWithAPath() {
    assertTrue(documents.parseClientId(ID).isPresent());
    assertTrue(documents.parseClientId("https://client.example.org:443/a").isPresent());
    // Punycode is kept as it is, against homographs.
    assertTrue(documents.parseClientId("https://xn--e1afmkfd.example/a").isPresent());
  }

  @Test
  void parseClientId_refusesEveryOtherForm() {
    for (String id :
        List.of(
            "http://client.example.org/a",
            "HTTPS://client.example.org/a",
            "https://client.example.org",
            "https://client.example.org/",
            "https://user@client.example.org/a",
            "https://user:pw@client.example.org/a",
            "https://client.example.org/a#frag",
            "https://client.example.org/a?x=1",
            "https://client.example.org/a?",
            "https://client.example.org:8443/a",
            "https://Client.Example.org/a",
            "https://client.example.org/a/../b",
            "https://client.example.org/a/./b",
            "https://client.example.org/a/%2e%2e/b",
            "https://client.example.org/a/%2E/b",
            "https://127.0.0.1/a",
            "https://[::1]/a",
            "https://10.0.0.1/a",
            "https://localhost/a",
            "https://app.localhost/a",
            "https://printer.local/a",
            "https://client.example.org/é",
            "https://client.example.org/a b",
            "https://client..example.org/a",
            "https://" + "a".repeat(250) + ".org/x")) {
      assertTrue(documents.parseClientId(id).isEmpty(), id);
    }
  }

  @Test
  void parseClientId_refusesThePlatformHosts() {
    assertTrue(documents.parseClientId("https://pedalons.fr/a").isEmpty());
    assertTrue(documents.parseClientId("https://www.pedalons.fr/a").isEmpty());
    assertTrue(documents.parseClientId("https://www.example-site.test/a").isEmpty());
    assertTrue(documents.parseClientId("https://alias.example-site.test/a").isEmpty());
    // The audience of the API is a URL on the platform's own host.
    assertTrue(documents.parseClientId("https://www.example-site.test/api").isEmpty());
    assertTrue(documents.parseClientId("https://notpedalons.fr/a").isPresent());
  }

  @Test
  void hostOf_namesTheHostOfAnAcceptableId() {
    assertEquals("client.example.org", ClientMetadataDocuments.hostOf(ID));
    assertNull(ClientMetadataDocuments.hostOf("pedalons:mcp"));
  }

  @Test
  void resolve_ofAnIdThatIsNotAUrl_isEmpty_andReadsNothing() {
    assertTrue(documents.resolve("pdl_abc", 1L, 1L).isEmpty());
    assertEquals(0, fetches.get());
  }

  @Test
  void resolve_ofABadForm_readsNothing() {
    assertEquals(
        ErrorCode.OAUTH_CLIENT_METADATA_INVALID, invalidCode("https://client.example.org/"));
    assertEquals(0, fetches.get());
  }

  // --- The document ---

  @Test
  void aValidDocument_isRead() {
    bodies.put(
        ID,
        doc(
            ID,
            "\"client_name\":\"Assistant du club\",\"token_endpoint_auth_method\":\"none\","
                + "\"grant_types\":[\"authorization_code\",\"refresh_token\"],\"response_types\":[\"code\"],"
                + "\"logo_uri\":\"https://client.example.org/logo.png\""));
    var metadata = documents.resolve(ID, 1L, 1L).orElseThrow();
    assertEquals("Assistant du club", metadata.name());
    assertEquals("client.example.org", metadata.host());
    assertEquals(List.of("https://client.example.org/cb"), metadata.redirectUris());
  }

  /**
   * The document ChatGPT serves (read on 2026-12-20, its id and redirect swapped for the test's): it
   * prefers private_key_jwt, lists `none` beside it, and carries keys and a grant of its own.
   * Accepted as a public client; its keys are never fetched.
   */
  @Test
  void aClientThatAlsoWorksWithoutAuthentication_isRead() {
    bodies.put(
        ID,
        doc(
            ID,
            "\"client_uri\":\"https://client.example.org/\",\"client_name\":\"ChatGPT\","
                + "\"client_ip_ranges_uri\":\"https://client.example.org/ranges.json\","
                + "\"logo_uri\":\"https://client.example.org/logo.png\","
                + "\"token_endpoint_auth_method\":\"private_key_jwt\","
                + "\"token_endpoint_auth_methods_supported\":[\"none\",\"private_key_jwt\"],"
                + "\"grant_types\":[\"authorization_code\",\"refresh_token\","
                + "\"urn:ietf:params:oauth:grant-type:jwt-bearer\"],\"response_types\":[\"code\"],"
                + "\"token_endpoint_auth_signing_alg\":\"RS256\","
                + "\"jwks_uri\":\"https://client.example.org/jwks.json\""));
    var metadata = documents.resolve(ID, 1L, 1L).orElseThrow();
    assertEquals("ChatGPT", metadata.name());
    assertEquals(List.of("https://client.example.org/cb"), metadata.redirectUris());
  }

  @Test
  void aMissingName_isTheHost() {
    bodies.put(ID, doc(ID, ""));
    assertEquals("client.example.org", documents.resolve(ID, 1L, 1L).orElseThrow().name());
  }

  @Test
  void aMissingName_onAHostThatPassesForThePlatform_isRefused() {
    String id = "https://my-pedalons.example.org/client.json";
    bodies.put(id, doc(id, ""));
    assertEquals(ErrorCode.OAUTH_CLIENT_METADATA_INVALID, invalidCode(id));
    // A declared name is judged by the same rule; a host that is fine still passes without one.
    String other = "https://client.example.org/other.json";
    bodies.put(other, doc(other, "\"client_name\":\"Assistant\""));
    assertEquals("Assistant", documents.resolve(other, 1L, 1L).orElseThrow().name());
  }

  @Test
  void localhostIsAcceptedInADocument() {
    bodies.put(
        ID,
        "{\"client_id\":\""
            + ID
            + "\",\"redirect_uris\":[\"http://localhost/cb\","
            + "\"http://127.0.0.1/cb\"]}");
    assertEquals(
        List.of("http://localhost/cb", "http://127.0.0.1/cb"),
        documents.resolve(ID, 1L, 1L).orElseThrow().redirectUris());
  }

  @Test
  void invalidDocuments_areRefused() {
    String uris = "\"redirect_uris\":[\"https://client.example.org/cb\"]";
    List<String> bad =
        List.of(
            // client_id differs by a trailing slash
            "{\"client_id\":\"" + ID + "/\"," + uris + "}",
            "{" + uris + "}",
            "{\"client_id\":\"" + ID + "\",\"redirect_uris\":[]}",
            "{\"client_id\":\""
                + ID
                + "\",\"redirect_uris\":[\"https://a.test/1\",\"https://a.test/2\","
                + "\"https://a.test/3\",\"https://a.test/4\",\"https://a.test/5\",\"https://a.test/6\","
                + "\"https://a.test/7\",\"https://a.test/8\",\"https://a.test/9\",\"https://a.test/10\","
                + "\"https://a.test/11\"]}",
            "{\"client_id\":\"" + ID + "\",\"redirect_uris\":[\"not a uri\"]}",
            "{\"client_id\":\""
                + ID
                + "\",\"redirect_uris\":[\"https://a.test/1\",\"https://a.test/1\"]}",
            "{\"client_id\":\"" + ID + "\",\"redirect_uris\":[\"javascript:alert(1)\"]}",
            doc(ID, "\"client_secret\":\"s\""),
            doc(ID, "\"token_endpoint_auth_method\":\"client_secret_basic\""),
            // a client that can only authenticate: never run as a public one
            doc(ID, "\"token_endpoint_auth_method\":\"private_key_jwt\""),
            doc(
                ID,
                "\"token_endpoint_auth_method\":\"private_key_jwt\","
                    + "\"token_endpoint_auth_methods_supported\":[\"private_key_jwt\"]"),
            doc(
                ID,
                "\"token_endpoint_auth_method\":\"private_key_jwt\","
                    + "\"token_endpoint_auth_methods_supported\":\"none\""),
            doc(ID, "\"grant_types\":[\"refresh_token\"]"),
            doc(ID, "\"response_types\":[\"code\",\"token\"]"),
            doc(ID, "\"client_name\":\"Pedalons Assistant\""),
            doc(ID, "\"client_name\":\"Pédalons officiel\""),
            doc(ID, "\"client_name\":\"Assi\\u202Estant\""),
            doc(ID, "\"client_name\":\"Pеdalons\""),
            doc(ID, "\"client_name\":\"" + "x".repeat(61) + "\""),
            doc(ID, "\"client_name\":\"{{appName}}\""),
            // a duplicated key
            "{\"client_id\":\"" + ID + "\",\"client_id\":\"" + ID + "\"," + uris + "}",
            // too deep
            doc(ID, "\"x\":" + "[".repeat(12) + "]".repeat(12)),
            "[1,2]",
            "not json");
    for (String body : bad) {
      documents.clear();
      bodies.put(ID, body);
      assertEquals(ErrorCode.OAUTH_CLIENT_METADATA_INVALID, invalidCode(ID), body);
    }
  }

  @Test
  void anUnreadableDocument_isRefused_theSameWay() {
    assertEquals(ErrorCode.OAUTH_CLIENT_METADATA_INVALID, invalidCode(ID));
  }

  // --- The cache ---

  @Test
  void twoResolutions_readOnce_andASuccessExpiresAfterFiveMinutes() {
    bodies.put(ID, doc(ID, ""));
    documents.resolve(ID, 1L, 1L);
    documents.resolve(ID, 1L, 2L);
    assertEquals(1, fetches.get());
    now.set(now.get().plus(Duration.ofMinutes(5)).plusSeconds(1));
    documents.resolve(ID, 1L, 1L);
    assertEquals(2, fetches.get());
  }

  @Test
  void aFailure_isKeptForOneMinute() {
    invalidCode(ID);
    invalidCode(ID);
    assertEquals(1, fetches.get());
    now.set(now.get().plusSeconds(61));
    bodies.put(ID, doc(ID, ""));
    assertTrue(documents.resolve(ID, 1L, 1L).isPresent());
    assertEquals(2, fetches.get());
  }

  // --- The rate limit ---

  @Test
  void perUserLimit_countsTheReadsThatMissTheCache() {
    documents = build(2, 200);
    for (int i = 1; i <= 3; i++) {
      bodies.put("https://c" + i + ".example.org/x", doc("https://c" + i + ".example.org/x", ""));
    }
    documents.resolve("https://c1.example.org/x", 1L, 7L);
    documents.resolve("https://c1.example.org/x", 1L, 7L); // from the cache: not counted
    documents.resolve("https://c2.example.org/x", 1L, 7L);
    TooManyRequestsException e =
        assertThrows(
            TooManyRequestsException.class,
            () -> documents.resolve("https://c3.example.org/x", 1L, 7L));
    assertEquals(ErrorCode.OAUTH_CLIENT_METADATA_RATE_LIMITED, e.getErrorCode());
    assertTrue(e.getRetryAfterSeconds() > 0);
    // Someone else is not concerned; the window slides.
    assertTrue(documents.resolve("https://c3.example.org/x", 1L, 8L).isPresent());
    now.set(now.get().plus(Duration.ofMinutes(11)));
    assertFalse(documents.resolve("https://c3.example.org/x", 1L, 7L).isEmpty());
  }

  @Test
  void globalLimit_appliesToEveryone() {
    documents = build(10, 2);
    for (int i = 1; i <= 3; i++) {
      bodies.put("https://c" + i + ".example.org/x", doc("https://c" + i + ".example.org/x", ""));
    }
    documents.resolve("https://c1.example.org/x", 1L, 1L);
    documents.resolve("https://c2.example.org/x", 1L, 2L);
    assertThrows(
        TooManyRequestsException.class,
        () -> documents.resolve("https://c3.example.org/x", 1L, 3L));
  }

  @Test
  void perDomainLimit_keepsTheOtherDomainsReading() {
    documents = build(10, 2, 200);
    for (int i = 1; i <= 3; i++) {
      bodies.put("https://c" + i + ".example.org/x", doc("https://c" + i + ".example.org/x", ""));
    }
    documents.resolve("https://c1.example.org/x", 1L, 1L);
    documents.resolve("https://c2.example.org/x", 1L, 2L);
    TooManyRequestsException e =
        assertThrows(
            TooManyRequestsException.class,
            () -> documents.resolve("https://c3.example.org/x", 1L, 3L));
    assertEquals(ErrorCode.OAUTH_CLIENT_METADATA_RATE_LIMITED, e.getErrorCode());
    // Another domain is not concerned.
    assertTrue(documents.resolve("https://c3.example.org/x", 2L, 4L).isPresent());
  }

  @SuppressWarnings("unused")
  private static URI unused() {
    return null;
  }
}
