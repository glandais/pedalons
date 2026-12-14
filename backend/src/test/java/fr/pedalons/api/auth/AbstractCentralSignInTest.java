package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.domain.user.User;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.platform.DomainAliasRepository;
import fr.pedalons.service.auth.CentralSignInCookie;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.TokenSigner;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;

/**
 * The central sign-in of a team's own domain (docs/LEDGER_*.md API-269): an alias of the default
 * domain, pinned on {@code team1}, and helpers to drive start, issue and callback the way a
 * browser does (no redirect followed, the binding cookie carried by hand).
 */
abstract class AbstractCentralSignInTest extends AbstractResourceTest {

  protected static final String ALIAS_HOST = "club.localhost";
  protected static final String ALIAS_ORIGIN = "http://club.localhost";
  protected static final String ALIAS_NAME = "Club Exemple";
  protected static final String BINDING_COOKIE = CentralSignInCookie.name(false);
  protected static final String USER_AGENT = "CentralSignInTest/1.0";
  protected static final String CLIENT_IP = "203.0.113.7";
  protected static final String START = "/api/auth/central/start";
  protected static final String AUTHORIZE = "/api/auth/central/authorize";
  protected static final String CALLBACK = "/api/auth/central/callback";

  @Inject protected TokenSigner tokenSigner;
  @Inject protected OAuthAuthorizationCodeRepository codeRepository;
  @Inject protected AuthSessionRepository sessionRepository;
  @Inject protected DomainAliasRepository aliasRepository;

  protected DomainAlias alias;

  /** What {@code start} handed the browser: the cookie value, and the state and challenge it sent. */
  protected record Started(String cookie, String state, String challenge, String location) {
    CentralSignInCookie.Parsed parsed() {
      return CentralSignInCookie.parse(cookie).orElseThrow();
    }
  }

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    tokenSigner.setOidcFormForTest(true);
    alias = dataService.createDomainAlias(ALIAS_HOST, domain, team1, ALIAS_NAME, ALIAS_ORIGIN);
  }

  @AfterEach
  void restoreOidcForm() {
    tokenSigner.setOidcFormForTest(true);
  }

  protected String aliasTsid() {
    return TsidUtils.toString(alias.getId());
  }

  protected String clientId() {
    return "alias:" + aliasTsid();
  }

  protected String issuer() {
    return Issuers.of(domain);
  }

  protected static String enc(String value) {
    return URLEncoder.encode(value, StandardCharsets.UTF_8);
  }

  protected static Map<String, String> query(String url) {
    Map<String, String> out = new LinkedHashMap<>();
    String raw = URI.create(url).getRawQuery();
    if (raw == null) {
      return out;
    }
    for (String pair : raw.split("&")) {
      int eq = pair.indexOf('=');
      out.put(
          URLDecoder.decode(pair.substring(0, eq), StandardCharsets.UTF_8),
          URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8));
    }
    return out;
  }

  protected Response startOn(@Nullable String host, @Nullable String next, @Nullable String mode) {
    RequestSpecification spec = given().redirects().follow(false);
    if (host != null) {
      spec = spec.header("X-Forwarded-Host", host);
    }
    if (next != null) {
      spec = spec.queryParam("next", next);
    }
    if (mode != null) {
      spec = spec.queryParam("mode", mode);
    }
    return spec.when().get(START);
  }

  /** {@code start} on the alias, its answer read. */
  protected Started start(String next) {
    Response response = startOn(ALIAS_HOST, next, null);
    response.then().statusCode(302);
    String location = response.getHeader("Location");
    Map<String, String> q = query(location);
    return new Started(
        response.getCookie(BINDING_COOKIE), q.get("state"), q.get("code_challenge"), location);
  }

  /** The body of an issue request, for the alias's client, with this start's state and challenge. */
  protected Map<String, Object> issueBody(Started started) {
    Map<String, Object> body = new HashMap<>();
    body.put("clientId", clientId());
    body.put("state", started.state());
    body.put("codeChallenge", started.challenge());
    body.put("codeChallengeMethod", "S256");
    return body;
  }

  protected Response issue(String token, Map<String, Object> body) {
    return given()
        .auth()
        .oauth2(token)
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .post(AUTHORIZE);
  }

  /** The code of an issue for {@code user} on this start, read from the redirect it answers. */
  protected String issueCodeFor(User user, Started started) {
    String redirectUri =
        issue(testTokens.site(user), issueBody(started))
            .then()
            .statusCode(200)
            .extract()
            .path("redirectUri");
    return query(redirectUri).get("code");
  }

  protected Response callbackOn(
      @Nullable String host,
      Map<String, String> params,
      @Nullable String bindingCookie,
      @Nullable String refreshToken) {
    RequestSpecification spec =
        given()
            .redirects()
            .follow(false)
            .header("User-Agent", USER_AGENT)
            .header("X-Forwarded-For", CLIENT_IP);
    if (host != null) {
      spec = spec.header("X-Forwarded-Host", host);
    }
    if (bindingCookie != null) {
      spec = spec.cookie(BINDING_COOKIE, bindingCookie);
    }
    if (refreshToken != null) {
      spec = spec.cookie("refresh_token", refreshToken);
    }
    return spec.queryParams(params).when().get(CALLBACK);
  }

  protected Response callback(String code, Started started) {
    return callbackOn(ALIAS_HOST, params(code, started.state(), issuer()), started.cookie(), null);
  }

  protected static Map<String, String> params(
      @Nullable String code, @Nullable String state, @Nullable String iss) {
    Map<String, String> p = new LinkedHashMap<>();
    if (code != null) {
      p.put("code", code);
    }
    if (state != null) {
      p.put("state", state);
    }
    if (iss != null) {
      p.put("iss", iss);
    }
    return p;
  }

  /** A code row for {@code user}, written by hand (what a wrong client, alias or challenge needs). */
  protected String insertCode(
      User user, String clientId, String redirectUri, String challenge, Instant expiresAt) {
    String code = TokenUtils.generateSecureToken();
    QuarkusTransaction.requiringNew()
        .run(() ->
            codeRepository.persist(
                new OAuthAuthorizationCode(
                    TokenUtils.hashToken(code),
                    clientId,
                    redirectUri,
                    challenge,
                    domain.getId(),
                    codeRepository.getEntityManager().getReference(User.class, user.getId()),
                    expiresAt)));
    return code;
  }

  protected String insertCode(User user, String clientId, String challenge) {
    return insertCode(
        user,
        clientId,
        ALIAS_ORIGIN + CALLBACK,
        challenge,
        Instant.now().plus(Duration.ofMinutes(2)));
  }

  protected long codeCount() {
    return QuarkusTransaction.requiringNew().call(() -> codeRepository.count());
  }

  protected long aliasSessionCount() {
    return QuarkusTransaction.requiringNew()
        .call(() -> sessionRepository.count("aliasId = ?1", alias.getId()));
  }

  protected void setAliasBaseUrl(String baseUrl) {
    QuarkusTransaction.requiringNew()
        .run(() -> aliasRepository.findById(alias.getId()).setBaseUrl(baseUrl));
  }
}
