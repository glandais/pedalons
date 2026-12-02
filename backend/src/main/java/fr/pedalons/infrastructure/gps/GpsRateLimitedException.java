package fr.pedalons.infrastructure.gps;

import fr.pedalons.common.exception.InternalException;
import fr.pedalons.dto.error.ErrorCode;
import java.io.IOException;

/**
 * A GPS service answered 429 to a token call: not a refusal of the grant, only a pause to respect
 * (docs/LEDGER_*.md API-61). An {@link InternalException} like any other token failure, so callers
 * that do not tell them apart treat it as a passing failure.
 */
public class GpsRateLimitedException extends InternalException {

  public GpsRateLimitedException(String service) {
    super(
        ErrorCode.GPS_TOKEN_EXCHANGE_FAILED,
        new IOException(service + " token request rate limited: 429"));
  }

  /** Whether {@code e}, or one of its causes, is a rate limit. */
  public static boolean isCausedBy(Throwable e) {
    for (Throwable t = e; t != null; t = t.getCause()) {
      if (t instanceof GpsRateLimitedException) {
        return true;
      }
      if (t.getCause() == t) {
        break;
      }
    }
    return false;
  }
}
