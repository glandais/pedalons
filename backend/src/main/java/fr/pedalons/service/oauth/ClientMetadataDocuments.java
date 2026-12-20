package fr.pedalons.service.oauth;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Expiry;
import com.github.benmanes.caffeine.cache.Ticker;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.infrastructure.oauth.ClientMetadataHttpClient;
import fr.pedalons.repository.platform.DomainAliasRepository;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.security.DomainResolver;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.net.URI;
import java.net.URISyntaxException;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.StreamReadConstraints;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.core.json.JsonFactory;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * A {@code client_id} that is the https URL of its metadata document (docs/LEDGER_*.md API-306,
 * draft-ietf-oauth-client-id-metadata-document): the application describes itself, the platform
 * vets nothing, and the consent screen says so.
 *
 * <p>Reading is the only thing here that touches the network, and it is reached from {@code GET} and
 * {@code POST /api/oauth/authorize} of a signed-in member alone; the token endpoint, anonymous,
 * never reads a document. A document is read through a cache (five minutes; a failure one minute, so
 * a client that cannot be read is not hammered), and the rate limit counts the reads that miss it.
 * Every failure is logged with its reason and answered the same way, {@code
 * OAUTH_CLIENT_METADATA_INVALID}, so the answer is no oracle on what the server can reach.
 */
@ApplicationScoped
public class ClientMetadataDocuments {

  private static final Logger LOG = Logger.getLogger(ClientMetadataDocuments.class);

  public static final int MAX_CLIENT_ID_LENGTH = 255;
  private static final int MAX_REDIRECT_URIS = 10;
  private static final Duration SUCCESS_TTL = Duration.ofMinutes(5);
  private static final Duration FAILURE_TTL = Duration.ofMinutes(1);
  private static final Pattern HOST = Pattern.compile("[a-z0-9.-]+");
  private static final Pattern PRINTABLE_ASCII = Pattern.compile("[\\x21-\\x7e]+");

  /** What a document says about its application, once judged. */
  public record ClientMetadata(
      String clientId, String name, String host, List<String> redirectUris) {}

  /** How a document is read; the HTTP client in production. */
  @FunctionalInterface
  public interface Fetcher {
    String fetch(URI url) throws Exception;
  }

  /** What the cache holds: the document, or the fact that it could not be used. */
  private record Result(@Nullable ClientMetadata metadata, @Nullable String failure) {}

  private static final JsonMapper MAPPER =
      JsonMapper.builder(
              JsonFactory.builder()
                  .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
                  .streamReadConstraints(
                      StreamReadConstraints.builder()
                          .maxNestingDepth(8)
                          .maxStringLength(2_000)
                          .build())
                  .build())
          .build();

  @ConfigProperty(name = "pedalons.oauth.client-metadata.enabled", defaultValue = "false")
  boolean enabled;

  @ConfigProperty(
      name = "pedalons.oauth.client-metadata.blocked-hosts",
      defaultValue = "pedalons.fr")
  List<String> blockedHosts;

  @ConfigProperty(name = "pedalons.oauth.client-metadata.rate.per-user", defaultValue = "5")
  int ratePerUser;

  @ConfigProperty(name = "pedalons.oauth.client-metadata.rate.per-domain", defaultValue = "50")
  int ratePerDomain;

  @ConfigProperty(name = "pedalons.oauth.client-metadata.rate.global", defaultValue = "200")
  int rateGlobal;

  @ConfigProperty(name = "pedalons.oauth.client-metadata.rate.window-minutes", defaultValue = "10")
  int windowMinutes;

  @Inject ClientMetadataHttpClient http;
  @Inject DomainResolver domainResolver;
  @Inject DomainAliasRepository domainAliasRepository;

  private Fetcher fetcher;
  private Supplier<Set<String>> ownHosts;
  private Clock clock = Clock.systemUTC();
  private Cache<String, Result> cache;
  private Cache<String, ArrayDeque<Long>> perUserWindows;
  private Cache<Long, ArrayDeque<Long>> perDomainWindows;
  private final ArrayDeque<Long> globalWindow = new ArrayDeque<>();
  private @Nullable Boolean enabledForTest;
  private @Nullable List<String> configuredBlockedHosts;

  /** For CDI. */
  ClientMetadataDocuments() {}

  /** The same service without a container, for the unit tests. */
  static ClientMetadataDocuments of(
      Fetcher fetcher,
      Supplier<Set<String>> ownHosts,
      List<String> blockedHosts,
      int ratePerUser,
      int ratePerDomain,
      int rateGlobal,
      int windowMinutes,
      Clock clock) {
    ClientMetadataDocuments d = new ClientMetadataDocuments();
    d.enabled = true;
    d.fetcher = fetcher;
    d.ownHosts = ownHosts;
    d.blockedHosts = blockedHosts;
    d.ratePerUser = ratePerUser;
    d.ratePerDomain = ratePerDomain;
    d.rateGlobal = rateGlobal;
    d.windowMinutes = windowMinutes;
    d.clock = clock;
    d.init();
    return d;
  }

  @PostConstruct
  void init() {
    if (fetcher == null) {
      fetcher = u -> http.fetch(u);
    }
    if (ownHosts == null) {
      ownHosts = this::platformHosts;
    }
    Ticker ticker = () -> clock.millis() * 1_000_000L;
    cache =
        Caffeine.newBuilder()
            .maximumSize(1000)
            .ticker(ticker)
            .expireAfter(
                new Expiry<String, Result>() {
                  @Override
                  public long expireAfterCreate(String key, Result value, long currentTime) {
                    return (value.metadata() != null ? SUCCESS_TTL : FAILURE_TTL).toNanos();
                  }

                  @Override
                  public long expireAfterUpdate(
                      String key, Result value, long currentTime, long currentDuration) {
                    return currentDuration;
                  }

                  @Override
                  public long expireAfterRead(
                      String key, Result value, long currentTime, long currentDuration) {
                    return currentDuration;
                  }
                })
            .build();
    perUserWindows =
        Caffeine.newBuilder()
            .ticker(ticker)
            .expireAfterAccess(Duration.ofMinutes(Math.max(1, windowMinutes)))
            .build();
    perDomainWindows =
        Caffeine.newBuilder()
            .ticker(ticker)
            .expireAfterAccess(Duration.ofMinutes(Math.max(1, windowMinutes)))
            .build();
  }

  public boolean isEnabled() {
    return enabledForTest != null ? enabledForTest : enabled;
  }

  /** Tests only: forces the setting; null goes back to the configured one. */
  public void setEnabledForTest(@Nullable Boolean value) {
    this.enabledForTest = value;
  }

  /** Tests only: replaces the blocked hosts; null goes back to the configured list. */
  public void setBlockedHostsForTest(@Nullable List<String> hosts) {
    if (configuredBlockedHosts == null) {
      configuredBlockedHosts = blockedHosts;
    }
    blockedHosts = hosts != null ? hosts : configuredBlockedHosts;
  }

  /** Tests only: forgets every document and every window. */
  public void clear() {
    cache.invalidateAll();
    perUserWindows.invalidateAll();
    perDomainWindows.invalidateAll();
    synchronized (globalWindow) {
      globalWindow.clear();
    }
  }

  /** Whether a {@code client_id} has the shape of one that names a document (an https URL). */
  public static boolean looksLikeDocument(String clientId) {
    return clientId.startsWith("https://");
  }

  /** The host of an acceptable {@code client_id}, for the screens; null for anything else. */
  public static @Nullable String hostOf(String clientId) {
    return shape(clientId).map(URI::getHost).orElse(null);
  }

  /**
   * The URL a {@code client_id} is, when its form is acceptable: at most 255 printable ASCII
   * characters, https, a host in lower case that is not an IP literal nor a local name, no
   * credentials, port, query or fragment (port 443 allowed), a path that is not empty, not {@code /},
   * and with no dot segment. The host is neither blocked nor one of this domain's own (no
   * application may bear the platform's name or audience). No network.
   */
  public Optional<URI> parseClientId(String clientId) {
    Optional<URI> uri = shape(clientId);
    if (uri.isEmpty()) {
      return uri;
    }
    String host = uri.get().getHost();
    for (String blocked : blockedHosts) {
      String b = blocked.trim().toLowerCase(Locale.ROOT);
      if (!b.isEmpty() && (host.equals(b) || host.endsWith("." + b))) {
        return Optional.empty();
      }
    }
    if (ownHosts.get().contains(host)) {
      return Optional.empty();
    }
    return uri;
  }

  /** The form alone, with no list of hosts. */
  static Optional<URI> shape(String clientId) {
    if (clientId.length() > MAX_CLIENT_ID_LENGTH
        || !PRINTABLE_ASCII.matcher(clientId).matches()
        || clientId.indexOf('?') >= 0
        || clientId.indexOf('#') >= 0) {
      return Optional.empty();
    }
    URI uri;
    try {
      uri = new URI(clientId);
    } catch (URISyntaxException e) {
      return Optional.empty();
    }
    String host = uri.getHost();
    String path = uri.getRawPath();
    if (!"https".equals(uri.getScheme())
        || uri.getRawUserInfo() != null
        || uri.getRawFragment() != null
        || uri.getRawQuery() != null
        || (uri.getPort() != -1 && uri.getPort() != 443)
        || host == null
        || !HOST.matcher(host).matches()
        || host.startsWith(".")
        || host.endsWith(".")
        || host.contains("..")
        || host.matches("[0-9.]+")
        || host.equals("localhost")
        || host.endsWith(".localhost")
        || host.endsWith(".local")
        || path == null
        || path.isEmpty()
        || path.equals("/")) {
      return Optional.empty();
    }
    for (String segment : path.split("/", -1)) {
      String decoded = segment.toLowerCase(Locale.ROOT).replace("%2e", ".");
      if (decoded.equals(".") || decoded.equals("..")) {
        return Optional.empty();
      }
    }
    return Optional.of(uri);
  }

  /**
   * Reads the document a {@code client_id} points to. Empty when the id is not one that names a
   * document; {@code OAUTH_CLIENT_METADATA_INVALID} when it does and cannot be used, {@code
   * OAUTH_CLIENT_METADATA_RATE_LIMITED} when too many were read lately.
   */
  public Optional<ClientMetadata> resolve(String clientId, Long domainId, Long userId) {
    if (!looksLikeDocument(clientId)) {
      return Optional.empty();
    }
    URI url = parseClientId(clientId).orElseThrow(ClientMetadataDocuments::invalid);
    Result result =
        cache.get(
            clientId,
            id -> {
              admit(domainId, userId);
              return read(id, url);
            });
    if (result.metadata() == null) {
      throw invalid();
    }
    return Optional.of(result.metadata());
  }

  private Result read(String clientId, URI url) {
    try {
      return new Result(parse(clientId, fetcher.fetch(url)), null);
    } catch (Failure e) {
      LOG.infov("Client metadata document {0} refused: {1}", clientId, e.getMessage());
      return new Result(null, e.getMessage());
    } catch (Exception e) {
      LOG.infov("Client metadata document {0} not read: {1}", clientId, e.getMessage());
      return new Result(null, "unreadable");
    }
  }

  private static final class Failure extends Exception {
    private static final long serialVersionUID = 1L;

    Failure(String reason) {
      super(reason);
    }
  }

  private ClientMetadata parse(String clientId, String body) throws Failure {
    JsonNode root;
    try {
      root = MAPPER.readTree(body);
    } catch (RuntimeException e) {
      throw new Failure("not valid JSON");
    }
    if (root == null || !root.isObject()) {
      throw new Failure("not an object");
    }
    if (!root.path("client_id").isString() || !clientId.equals(root.get("client_id").asString())) {
      throw new Failure("client_id differs from the URL");
    }
    JsonNode uris = root.get("redirect_uris");
    if (uris == null || !uris.isArray() || uris.isEmpty() || uris.size() > MAX_REDIRECT_URIS) {
      throw new Failure("redirect_uris is not an array of 1 to 10");
    }
    List<String> redirects = new ArrayList<>();
    Set<String> seen = new HashSet<>();
    for (JsonNode node : uris) {
      if (!node.isString()) {
        throw new Failure("a redirect_uri is not a string");
      }
      String uri;
      try {
        uri = OAuthRedirectUris.normalizeForMetadataDocument(node.asString()).uri();
      } catch (BadRequestException e) {
        throw new Failure("a redirect_uri is not acceptable");
      }
      if (!seen.add(uri)) {
        throw new Failure("a redirect_uri is repeated");
      }
      redirects.add(uri);
    }
    // Every client is public here: PKCE is the proof, nothing authenticates at the token endpoint.
    // A document is accepted when the client can work that way: no method named, `none`, or a
    // preferred method of its own beside a `token_endpoint_auth_methods_supported` that lists
    // `none`
    // (ChatGPT prefers private_key_jwt and says it also works without). A client that can only
    // authenticate is refused rather than silently run as a public one (API-306).
    JsonNode method = root.get("token_endpoint_auth_method");
    if (method != null && !(method.isString() && method.asString().equals("none"))) {
      JsonNode supported = root.get("token_endpoint_auth_methods_supported");
      if (supported == null
          || !strings(supported, "token_endpoint_auth_methods_supported").contains("none")) {
        throw new Failure("token_endpoint_auth_method is not none");
      }
    }
    // A secret has no place in a public document. Keys (jwks, jwks_uri) may be there for the
    // client's other method: they are never read, nothing is fetched from them.
    if (root.has("client_secret")) {
      throw new Failure("client_secret present");
    }
    // The grants the client may use elsewhere do not matter: the token endpoint serves
    // authorization_code and refresh_token, and nothing else.
    JsonNode grants = root.get("grant_types");
    if (grants != null && !strings(grants, "grant_types").contains("authorization_code")) {
      throw new Failure("grant_types without authorization_code");
    }
    JsonNode responses = root.get("response_types");
    if (responses != null && !strings(responses, "response_types").equals(Set.of("code"))) {
      throw new Failure("response_types is not code");
    }
    String host = URI.create(clientId).getHost();
    String name = host;
    JsonNode declared = root.get("client_name");
    if (declared == null) {
      // No name: the host is shown, so it must pass the rule a declared name passes. A host that
      // reads as the platform's name is refused rather than shown (API-306).
      if (OAuthClientService.passesForThePlatform(host)) {
        throw new Failure("no client_name and a host that passes for the platform");
      }
    } else {
      if (!declared.isString()) {
        throw new Failure("client_name is not a string");
      }
      try {
        name = OAuthClientService.checkName(declared.asString());
      } catch (BadRequestException e) {
        throw new Failure("client_name not acceptable");
      }
    }
    return new ClientMetadata(clientId, name, host, List.copyOf(redirects));
  }

  private static Set<String> strings(JsonNode array, String field) throws Failure {
    if (!array.isArray()) {
      throw new Failure(field + " is not an array");
    }
    Set<String> out = new HashSet<>();
    for (JsonNode node : array) {
      if (!node.isString()) {
        throw new Failure(field + " holds a non-string");
      }
      out.add(node.asString());
    }
    return out;
  }

  /**
   * The sliding windows, counted on a miss of the cache only: per person, per domain (so the
   * accounts of one domain cannot use up the reads of the others) and global.
   */
  private void admit(Long domainId, Long userId) {
    long now = clock.millis();
    long windowMs = Duration.ofMinutes(Math.max(1, windowMinutes)).toMillis();
    ArrayDeque<Long> user =
        perUserWindows.get(domainId + ":" + userId, k -> new ArrayDeque<>(ratePerUser + 1));
    ArrayDeque<Long> domain =
        perDomainWindows.get(domainId, k -> new ArrayDeque<>(ratePerDomain + 1));
    synchronized (this) {
      trim(user, now, windowMs);
      trim(domain, now, windowMs);
      trim(globalWindow, now, windowMs);
      ArrayDeque<Long> blocking = null;
      if (user.size() >= ratePerUser) {
        blocking = user;
      } else if (domain.size() >= ratePerDomain) {
        blocking = domain;
      } else if (globalWindow.size() >= rateGlobal) {
        blocking = globalWindow;
      }
      if (blocking != null) {
        long retryMs = blocking.peekFirst() + windowMs - now;
        throw new TooManyRequestsException(
            ErrorCode.OAUTH_CLIENT_METADATA_RATE_LIMITED, (retryMs + 999) / 1000);
      }
      user.addLast(now);
      domain.addLast(now);
      globalWindow.addLast(now);
    }
  }

  private static void trim(ArrayDeque<Long> window, long now, long windowMs) {
    while (!window.isEmpty() && window.peekFirst() <= now - windowMs) {
      window.pollFirst();
    }
  }

  private static BadRequestException invalid() {
    return new BadRequestException(ErrorCode.OAUTH_CLIENT_METADATA_INVALID);
  }

  /** The hosts of this domain: its own and its aliases'. */
  private Set<String> platformHosts() {
    Set<String> hosts = new HashSet<>();
    String host = URI.create(Issuers.of(domainResolver.getDomain())).getHost();
    if (host != null) {
      hosts.add(host.toLowerCase(Locale.ROOT));
    }
    for (DomainAlias alias : domainAliasRepository.listByDomain(domainResolver.getDomainId())) {
      hosts.add(alias.getHostname().toLowerCase(Locale.ROOT));
    }
    return hosts;
  }
}
