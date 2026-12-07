package fr.pedalons.service.gps;

import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.repository.gps.GpsRouteSyncRepository;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.LockModeType;
import java.util.Arrays;
import org.jboss.logging.Logger;

/**
 * Deletes a Garmin connection whose authorization the member withdrew at Garmin (docs/LEDGER_*.md
 * API-252).
 *
 * <p><b>One refusal is not a proof.</b> A wrong client secret, or a new Garmin app for the domain,
 * refuses every refresh; an outage may answer 401 to valid tokens. Deleting on either would lose
 * every member's connection and automatic sending setting at once. The caller therefore needs two
 * signs: the API's 401 and a refused refresh, or one of them and Garmin's deregistration notice.
 * With a single one, the connection is marked as needing a reconnection.
 */
@ApplicationScoped
public class GpsConnectionRevocation {

  private static final Logger LOG = Logger.getLogger(GpsConnectionRevocation.class);

  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject GpsRouteSyncRepository routeSyncRepository;

  /** Whether a withdrawn authorization deletes the connection: Garmin only. */
  public static boolean appliesTo(GpsServiceType serviceType) {
    return serviceType == GpsServiceType.GARMIN;
  }

  /**
   * Deletes the connection and its tracking rows, in the caller's transaction, unless its token is
   * no longer {@code refusedToken}: the member reconnected, or another caller refreshed it.
   *
   * @return false when nothing was deleted
   */
  public boolean delete(Long connectionId, byte[] refusedToken) {
    GpsServiceConnection connection =
        connectionRepository.findById(connectionId, LockModeType.PESSIMISTIC_WRITE);
    if (connection == null
        || !appliesTo(connection.getServiceType())
        || !Arrays.equals(connection.getAccessTokenEncrypted(), refusedToken)) {
      return false;
    }
    routeSyncRepository.deleteByConnection(connectionId);
    connectionRepository.delete(connection);
    LOG.infof(
        "Connection %d deleted: authorization withdrawn at %s",
        connectionId, connection.getServiceType());
    return true;
  }
}
