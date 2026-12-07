package fr.pedalons.infrastructure.gps;

import fr.pedalons.common.exception.InternalException;
import fr.pedalons.dto.error.ErrorCode;
import java.io.IOException;
import java.net.http.HttpResponse;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * What the logs keep of a GPS service's refusal. Never the body of a refused token: Garmin repeats
 * the refresh token in it, with the member's Garmin identifier (docs/LEDGER_*.md API-252), and a
 * wrong client secret gets a token refused that is still good.
 */
final class GpsErrors {

  /** OAuth 2.0's {@code error}, a fixed keyword; {@code error_description} is free text. */
  private static final Pattern OAUTH_ERROR =
      Pattern.compile("\"error\"\\s*:\\s*\"([a-z_]{1,40})\"");

  private GpsErrors() {}

  /** Logs a token endpoint's failure and gives the exception to throw. */
  static InternalException tokenFailure(Logger log, String service, HttpResponse<String> response) {
    int status = response.statusCode();
    String error = oauthError(response.body());
    if (GpsTokenRefusedException.isRefusal(status)) {
      log.warnf("%s token request refused: %d %s", service, status, error);
      return new GpsTokenRefusedException(service, status);
    }
    log.errorf("%s token request failed: %d %s", service, status, error);
    return new InternalException(
        ErrorCode.GPS_TOKEN_EXCHANGE_FAILED,
        new IOException(service + " token request failed: " + status));
  }

  static String oauthError(@Nullable String body) {
    Matcher matcher = OAUTH_ERROR.matcher(body != null ? body : "");
    return matcher.find() ? matcher.group(1) : "(no error code)";
  }

  /** A route call's failure: its status, and its body unless it is about the token. */
  static String describe(HttpResponse<String> response) {
    int status = response.statusCode();
    return status == 401 ? "401" : status + " " + response.body();
  }
}
