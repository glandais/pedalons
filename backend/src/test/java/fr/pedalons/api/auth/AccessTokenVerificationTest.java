package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.JwtKeys;
import io.quarkus.test.junit.QuarkusTest;
import io.smallrye.jwt.build.Jwt;
import jakarta.inject.Inject;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * What the API accepts as a bearer (docs/LEDGER_*.md API-268, API-273): the target form only. The
 * previous form ({@code iss: pedalons}, with or without {@code kid}, with or without {@code sid}),
 * an {@code id_token}, anything else opens nothing, not even an endpoint anyone may call: the bearer
 * is read before the endpoint is.
 */
@QuarkusTest
class AccessTokenVerificationTest extends AbstractResourceTest {

  private static final String OPEN_ENDPOINT = "/api/version";
  private static final String MEMBER_ENDPOINT = "/api/users/me";

  @Inject JwtKeys jwtKeys;

  /** The live session every forged token names: only the defect under test may refuse it. */
  private String liveSessionId;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    liveSessionId = TsidUtils.toString(testTokens.newSession(user1, null).getId());
  }

  private static int status(String path, String token) {
    return given().auth().oauth2(token).when().get(path).then().extract().statusCode();
  }

  private void assertOpens(String token) {
    org.junit.jupiter.api.Assertions.assertEquals(200, status(MEMBER_ENDPOINT, token));
  }

  private void assertRefused(String token) {
    org.junit.jupiter.api.Assertions.assertEquals(401, status(MEMBER_ENDPOINT, token));
    org.junit.jupiter.api.Assertions.assertEquals(401, status(OPEN_ENDPOINT, token));
  }

  private String issuer() {
    return Issuers.of(domain);
  }

  /** A token of the target form, valid until {@code adjust} spoils it. */
  private String forge(
      @Nullable String typ,
      @Nullable String kid,
      PrivateKey key,
      long ttlSeconds,
      Consumer<Map<String, Object>> adjust) {
    Map<String, Object> claims = new HashMap<>();
    claims.put("iss", issuer());
    claims.put("aud", issuer() + "/api");
    claims.put("sid", liveSessionId);
    claims.put("userId", TsidUtils.toString(user1.getId()));
    claims.put("domainId", TsidUtils.toString(domain.getId()));
    claims.put("groups", List.of("user"));
    adjust.accept(claims);
    var jws = Jwt.claims(claims).expiresIn(ttlSeconds).jws();
    if (kid != null) {
      jws = jws.keyId(kid);
    }
    if (typ != null) {
      jws = jws.type(typ);
    }
    return jws.sign(key);
  }

  private String forge(@Nullable String typ, Consumer<Map<String, Object>> adjust) {
    return forge(typ, jwtKeys.signingKid(), jwtKeys.signingKey(), 600, adjust);
  }

  // --- What is accepted ---

  @Test
  void aTokenOfTheTargetFormOpensTheApi() {
    assertOpens(testTokens.site(user1));
  }

  @Test
  void theForgedTokenWithoutAnyDefectOpensTheApi() {
    // The witness: every refusal below differs from it by the one defect it names.
    assertOpens(forge("at+jwt", c -> {}));
  }

  // --- What is refused ---

  @Test
  void aTokenOfThePreviousFormWithAKid_isRefused() {
    // What the site, the app and the devices were given until API-273.
    assertRefused(
        forge(
            "JWT",
            c -> {
              c.put("iss", "pedalons");
              c.put("sub", EMAIL1);
              c.put("email", EMAIL1);
              c.remove("aud");
              c.remove("sid");
            }));
  }

  @Test
  void aTokenOfTheReleaseBeforeWithoutAKid_isRefused() {
    String token =
        Jwt.claims()
            .issuer("pedalons")
            .subject(EMAIL1)
            .claim("email", EMAIL1)
            .claim("userId", TsidUtils.toString(user1.getId()))
            .claim("domainId", TsidUtils.toString(domain.getId()))
            .groups("user")
            .expiresIn(600)
            .jws()
            .sign(jwtKeys.signingKey());

    assertRefused(token);
  }

  @Test
  void aTokenOfThePreviousFormNamingASession_isRefused() {
    // What a paired device or an application was given until API-273: a live session is not enough.
    assertRefused(
        forge(
            "JWT",
            c -> {
              c.put("iss", "pedalons");
              c.remove("aud");
            }));
  }

  @Test
  void anIdToken_opensNothing() {
    // typ JWT, a URL as issuer, the application as audience, no userId.
    assertRefused(
        Jwt.claims()
            .issuer(issuer())
            .subject(TsidUtils.toString(user1.getId()))
            .audience("Mon appli")
            .expiresIn(600)
            .jws()
            .keyId(jwtKeys.signingKid())
            .type("JWT")
            .sign(jwtKeys.signingKey()));
  }

  @Test
  void aTokenWhoseAudienceIsAClient_isRefused() {
    assertRefused(forge("at+jwt", c -> c.put("aud", "Mon appli")));
  }

  // --- The audience of API-305: the API's own among at most two ---

  @Test
  void aTokenNamingTheApiAndAResource_opensTheApi() {
    assertOpens(
        forge("at+jwt", c -> c.put("aud", List.of(issuer() + "/api", "https://mcp.example/mcp"))));
  }

  @Test
  void aTokenNamingOnlyAResource_isRefused() {
    assertRefused(forge("at+jwt", c -> c.put("aud", List.of("https://mcp.example/mcp"))));
  }

  @Test
  void aTokenNamingAnotherDomainsApi_isRefused() {
    assertRefused(
        forge(
            "at+jwt",
            c ->
                c.put("aud", List.of("https://elsewhere.example/api", "https://mcp.example/mcp"))));
  }

  @Test
  void aTokenWithThreeAudiences_isRefused() {
    assertRefused(
        forge("at+jwt", c -> c.put("aud", List.of(issuer() + "/api", "https://a", "https://b"))));
  }

  @Test
  void aTokenNamingTheApiTwice_isRefused() {
    assertRefused(
        forge("at+jwt", c -> c.put("aud", List.of(issuer() + "/api", issuer() + "/api"))));
  }

  @Test
  void anIdTokenNamingTheApiAndAResource_isStillRefused() {
    assertRefused(
        forge("JWT", c -> c.put("aud", List.of(issuer() + "/api", "https://mcp.example/mcp"))));
  }

  @Test
  void aTokenWithoutAnAudience_isRefused() {
    assertRefused(forge("at+jwt", c -> c.remove("aud")));
  }

  @Test
  void aUrlIssuerWithTheOldType_isRefused() {
    assertRefused(forge("JWT", c -> {}));
    assertRefused(forge(null, c -> {}));
  }

  @Test
  void aTokenOfTheTargetFormWithoutASession_isRefused() {
    assertRefused(forge("at+jwt", c -> c.remove("sid")));
  }

  @Test
  void aTokenWithoutAUserOrADomain_isRefused() {
    assertRefused(forge("at+jwt", c -> c.remove("userId")));
    assertRefused(forge("at+jwt", c -> c.remove("domainId")));
  }

  @Test
  void theOldIssuerWithAnAudience_isRefused() {
    assertRefused(forge("JWT", c -> c.put("iss", "pedalons")));
  }

  @Test
  void theTargetTypeWithTheOldIssuer_isRefused() {
    assertRefused(
        forge(
            "at+jwt",
            c -> {
              c.put("iss", "pedalons");
              c.remove("aud");
            }));
  }

  @Test
  void anUnknownType_isRefused() {
    assertRefused(forge("foo", c -> {}));
  }

  @Test
  void anUnknownKid_isRefused() {
    assertRefused(forge("at+jwt", "not-a-known-kid", jwtKeys.signingKey(), 600, c -> {}));
  }

  @Test
  void aSignatureOfAnotherKey_isRefused() throws Exception {
    KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
    generator.initialize(2048);
    KeyPair stranger = generator.generateKeyPair();

    assertRefused(forge("at+jwt", jwtKeys.signingKid(), stranger.getPrivate(), 600, c -> {}));
    assertRefused(forge("at+jwt", null, stranger.getPrivate(), 600, c -> {}));
  }

  @Test
  void anExpiredToken_isRefused() {
    assertRefused(forge("at+jwt", jwtKeys.signingKid(), jwtKeys.signingKey(), -300, c -> {}));
  }

  @Test
  void aTokenThatIsNotAJwt_isRefused() {
    assertRefused("not-a-token");
  }
}
