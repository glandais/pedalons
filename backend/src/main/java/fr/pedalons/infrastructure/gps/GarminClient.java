package fr.pedalons.infrastructure.gps;

import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.InternalException;
import fr.pedalons.domain.gps.DomainGpsCredential;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.json.ExternalJson;
import fr.pedalons.service.gps.DomainGpsCredentialService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Garmin Connect GPS device integration client.
 * Implements OAuth 2.0 with PKCE and course upload via Garmin Training API.
 */
@ApplicationScoped
public class GarminClient implements GpsServiceClient {

  private static final Logger LOG = Logger.getLogger(GarminClient.class);

  private static final String AUTH_URL = "https://connect.garmin.com/oauth2Confirm";
  private static final String TOKEN_URL = "https://diauth.garmin.com/di-oauth2-service/oauth/token";
  static final String COURSE_UPLOAD_URL = "https://apis.garmin.com/training-api/courses/v1/course";
  static final String USER_ID_URL = "https://apis.garmin.com/partner-gateway/rest/user/id";
  static final String USER_PERMISSIONS_URL =
      "https://apis.garmin.com/partner-gateway/rest/user/permissions";
  static final String USER_REGISTRATION_URL =
      "https://apis.garmin.com/partner-gateway/rest/user/registration";
  private static final Duration CALL_TIMEOUT = Duration.ofSeconds(30);

  @Inject DomainGpsCredentialService credentialService;

  @Inject HttpClient httpClient;

  @Inject GarminCourseConverter courseConverter;

  @Inject @ExternalJson ObjectMapper objectMapper;

  /**
   * Whether the course carries the waypoints (docs/LEDGER_*.md WEB-100, C3c). Off by default: the
   * shape comes from an unofficial specification and was never tried on an Edge (C3a did not
   * include one).
   */
  @ConfigProperty(name = "pedalons.gps.garmin.course-points.enabled", defaultValue = "false")
  boolean coursePointsEnabled;

  /** For the tests. */
  public void setCoursePointsEnabled(boolean enabled) {
    this.coursePointsEnabled = enabled;
  }

  private DomainGpsCredential getCredential() {
    return credentialService
        .getCredentials(GpsServiceType.GARMIN)
        .orElseThrow(() -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED));
  }

  private String getClientId() {
    return getCredential().getClientId();
  }

  private String getClientSecret() {
    DomainGpsCredential credential = getCredential();
    String secret = credentialService.getDecryptedClientSecret(credential);
    if (secret == null) {
      throw new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED);
    }
    return secret;
  }

  @Override
  public GpsServiceType getServiceType() {
    return GpsServiceType.GARMIN;
  }

  @Override
  public boolean supportsPkce() {
    return true;
  }

  @Override
  public String getAuthorizationUrl(String state, String redirectUri) {
    // This should not be called for PKCE clients
    throw new UnsupportedOperationException("Garmin requires PKCE flow");
  }

  @Override
  public String getAuthorizationUrl(String state, String redirectUri, String codeChallenge) {
    return AUTH_URL
        + "?response_type=code"
        + "&client_id="
        + urlEncode(getClientId())
        + "&redirect_uri="
        + urlEncode(redirectUri)
        + "&state="
        + urlEncode(state)
        + "&code_challenge="
        + urlEncode(codeChallenge)
        + "&code_challenge_method=S256";
  }

  @Override
  public TokenResponse exchangeCode(String code, String redirectUri) {
    // This should not be called for PKCE clients
    throw new UnsupportedOperationException("Garmin requires PKCE flow");
  }

  @Override
  public TokenResponse exchangeCode(String code, String redirectUri, String codeVerifier) {
    String body =
        "grant_type=authorization_code"
            + "&code="
            + urlEncode(code)
            + "&redirect_uri="
            + urlEncode(redirectUri)
            + "&client_id="
            + urlEncode(getClientId())
            + "&client_secret="
            + urlEncode(getClientSecret())
            + "&code_verifier="
            + urlEncode(codeVerifier);

    return requestToken(body);
  }

  @Override
  public TokenResponse refreshToken(String refreshToken) {
    return refreshToken(getCredential(), refreshToken);
  }

  @Override
  public TokenResponse refreshToken(DomainGpsCredential credential, String refreshToken) {
    String secret = credentialService.getDecryptedClientSecret(credential);
    if (secret == null) {
      throw new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED);
    }
    String body =
        "grant_type=refresh_token"
            + "&refresh_token="
            + urlEncode(refreshToken)
            + "&client_id="
            + urlEncode(credential.getClientId())
            + "&client_secret="
            + urlEncode(secret);

    return requestToken(body);
  }

  private TokenResponse requestToken(String body) {
    try {
      HttpRequest request =
          HttpRequest.newBuilder()
              .uri(URI.create(TOKEN_URL))
              .header("Content-Type", "application/x-www-form-urlencoded")
              // Bounded like the route calls: the route sync's lease counts on it (API-120).
              .timeout(CALL_TIMEOUT)
              .POST(HttpRequest.BodyPublishers.ofString(body))
              .build();

      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());

      if (response.statusCode() != 200) {
        LOG.errorf("Garmin token request failed: %d %s", response.statusCode(), response.body());
        if (GpsTokenRefusedException.isRefusal(response.statusCode())) {
          throw new GpsTokenRefusedException("Garmin", response.statusCode());
        }
        throw new InternalException(
            ErrorCode.GPS_TOKEN_EXCHANGE_FAILED,
            new IOException("Garmin token request failed: " + response.statusCode()));
      }

      return parseTokenResponse(response.body());
    } catch (IOException | InterruptedException e) {
      throw new InternalException(ErrorCode.GPS_TOKEN_EXCHANGE_FAILED, e);
    }
  }

  private TokenResponse parseTokenResponse(String json) {
    try {
      JsonNode root = objectMapper.readTree(json);
      String accessToken = GpsJson.string(root, "access_token");
      String refreshToken = GpsJson.string(root, "refresh_token");
      Long expiresIn = GpsJson.longValue(root, "expires_in");
      // Garmin may return user info differently
      String userId = GpsJson.string(root, "user_id");

      return new TokenResponse(accessToken, refreshToken, expiresIn, userId);
    } catch (JacksonException e) {
      throw new InternalException(ErrorCode.GPS_TOKEN_EXCHANGE_FAILED, e);
    }
  }

  /** Creates a course on Garmin Connect. */
  @Override
  public GpsCallResult createRoute(GpsAuth auth, byte[] gpxContent, RouteMeta meta) {
    return sendCourse("POST", COURSE_UPLOAD_URL, auth, gpxContent, meta, null);
  }

  /**
   * {@code PUT …/course/{courseId}}: a full replacement, the whole course JSON again. Garmin answers
   * 204 with no body.
   */
  @Override
  public GpsCallResult updateRoute(
      GpsAuth auth, String externalId, byte[] gpxContent, RouteMeta meta) {
    return sendCourse("PUT", courseUrl(externalId), auth, gpxContent, meta, externalId);
  }

  /** {@code DELETE …/course/{courseId}} → 204. */
  @Override
  public GpsCallResult deleteRoute(GpsAuth auth, String externalId) {
    String url = courseUrl(externalId);
    try {
      HttpRequest request =
          HttpRequest.newBuilder()
              .uri(URI.create(url))
              .timeout(CALL_TIMEOUT)
              .header("Authorization", auth.authorizationHeader())
              .DELETE()
              .build();
      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());
      if (GpsCallResult.isSuccess(response)) {
        return new GpsCallResult.Ok(externalId);
      }
      LOG.warnf("Garmin course delete failed: %d %s", response.statusCode(), response.body());
      return GpsCallResult.ofFailure(response);
    } catch (IOException e) {
      LOG.warn("Failed to delete course on Garmin", e);
      return new GpsCallResult.Failed(0, e.getMessage() != null ? e.getMessage() : "I/O error");
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return new GpsCallResult.Failed(0, "Interrupted");
    }
  }

  /** {@code GET …/user/id} → {@code {"userId":"…"}}; null on any failure (logged). */
  @Override
  public @Nullable String fetchExternalUserId(GpsAuth auth) {
    try {
      HttpRequest request =
          HttpRequest.newBuilder()
              .uri(URI.create(USER_ID_URL))
              .timeout(CALL_TIMEOUT)
              .header("Authorization", auth.authorizationHeader())
              .GET()
              .build();
      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() != 200) {
        LOG.warnf("Garmin user id request failed: %d", response.statusCode());
        return null;
      }
      return GpsJson.string(objectMapper.readTree(response.body()), "userId");
    } catch (IOException | JacksonException e) {
      LOG.warnf("Garmin user id request failed: %s", e.getClass().getSimpleName());
      return null;
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return null;
    }
  }

  /** {@code GET …/user/permissions}: what the member still allows. Never throws. */
  public GarminPermissions fetchPermissions(GpsAuth auth) {
    try {
      HttpRequest request =
          HttpRequest.newBuilder()
              .uri(URI.create(USER_PERMISSIONS_URL))
              .timeout(CALL_TIMEOUT)
              .header("Authorization", auth.authorizationHeader())
              .GET()
              .build();
      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());
      return switch (response.statusCode()) {
        case 200 -> GarminPermissions.parse(response.body());
        case 401 -> new GarminPermissions.Unauthorized();
        default -> {
          LOG.warnf("Garmin permissions request failed: %d", response.statusCode());
          yield new GarminPermissions.Unknown();
        }
      };
    } catch (IOException e) {
      LOG.warnf("Garmin permissions request failed: %s", e.getClass().getSimpleName());
      return new GarminPermissions.Unknown();
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return new GarminPermissions.Unknown();
    }
  }

  /** {@code DELETE …/user/registration}: the member's registration is removed at Garmin. */
  @Override
  public void deregisterUser(GpsAuth auth) {
    try {
      HttpRequest request =
          HttpRequest.newBuilder()
              .uri(URI.create(USER_REGISTRATION_URL))
              .timeout(CALL_TIMEOUT)
              .header("Authorization", auth.authorizationHeader())
              .DELETE()
              .build();
      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());
      if (!GpsCallResult.isSuccess(response)) {
        LOG.warnf("Garmin user deregistration failed: %d", response.statusCode());
      }
    } catch (IOException | RuntimeException e) {
      LOG.warnf("Garmin user deregistration failed: %s", e.getClass().getSimpleName());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }

  static String courseUrl(String externalId) {
    return COURSE_UPLOAD_URL
        + "/"
        + URLEncoder.encode(externalId, StandardCharsets.UTF_8).replace("+", "%20");
  }

  private GpsCallResult sendCourse(
      String method,
      String url,
      GpsAuth auth,
      byte[] gpxContent,
      RouteMeta meta,
      @Nullable String knownId) {
    try {
      // Convert GPX to Garmin course JSON format
      // The course points go behind a flag, off until the shape has been tried on an Edge: a
      // refusal of the Courses API would block the sync of every route that has points
      String courseJson =
          courseConverter.convertToGarminCourse(
              gpxContent,
              meta.name(),
              coursePointsEnabled ? meta.coursePoints() : List.of(),
              meta.surfaceType());

      HttpRequest request =
          HttpRequest.newBuilder()
              .uri(URI.create(url))
              .timeout(CALL_TIMEOUT)
              .header("Authorization", auth.authorizationHeader())
              .header("Content-Type", "application/json")
              .method(
                  method, HttpRequest.BodyPublishers.ofString(courseJson, StandardCharsets.UTF_8))
              .build();

      HttpResponse<String> response =
          httpClient.send(request, HttpResponse.BodyHandlers.ofString());

      if (GpsCallResult.isSuccess(response)) {
        String courseId = readCourseId(response.body());
        LOG.infof(
            "Course %s on Garmin: %s",
            "POST".equals(method) ? "created" : "updated", courseId != null ? courseId : knownId);
        return new GpsCallResult.Ok(courseId != null ? courseId : knownId);
      }
      LOG.errorf("Garmin course %s failed: %d %s", method, response.statusCode(), response.body());
      return GpsCallResult.ofFailure(response);
    } catch (IOException e) {
      LOG.error("Failed to send course to Garmin", e);
      return new GpsCallResult.Failed(0, e.getMessage() != null ? e.getMessage() : "I/O error");
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return new GpsCallResult.Failed(0, "Interrupted");
    }
  }

  /** The id in a creation's answer; null for the empty body of a 204. */
  private @Nullable String readCourseId(@Nullable String body) {
    if (body == null || body.isBlank()) {
      return null;
    }
    try {
      JsonNode root = objectMapper.readTree(body);
      String courseId = GpsJson.string(root, "courseId");
      return courseId != null ? courseId : GpsJson.string(root, "id");
    } catch (JacksonException e) {
      return null;
    }
  }

  private String urlEncode(String value) {
    return URLEncoder.encode(value, StandardCharsets.UTF_8);
  }
}
