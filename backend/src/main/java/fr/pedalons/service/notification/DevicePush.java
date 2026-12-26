package fr.pedalons.service.notification;

import fr.pedalons.enums.PushPlatform;
import fr.pedalons.infrastructure.push.FcmClient;
import fr.pedalons.infrastructure.push.FcmException;
import fr.pedalons.repository.notification.PushDeviceRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/** Pushes one thing to every device of a person, and forgets the devices FCM no longer knows. */
@ApplicationScoped
public class DevicePush {

  private static final Logger LOG = Logger.getLogger(DevicePush.class);

  @Inject FcmClient fcm;
  @Inject PushDeviceRepository deviceRepository;

  private record Target(String token, PushPlatform platform) {}

  /**
   * To be called with no transaction open. No device is not a failure: it is the normal state for
   * everyone on the web.
   *
   * @return how many devices got it
   * @throws FcmException a transient failure, with nothing delivered: had one device got it,
   *     another attempt would push it twice
   */
  public int send(
      Long userId, String title, String body, Map<String, String> data, @Nullable Instant expiresAt)
      throws FcmException {
    List<Target> targets =
        QuarkusTransaction.requiringNew()
            .call(() ->
                deviceRepository.findByUser(userId).stream()
                    .map(device -> new Target(device.getToken(), device.getPlatform()))
                    .toList());
    List<String> dead = new ArrayList<>();
    int sent = 0;
    FcmException retryable = null;
    for (Target target : targets) {
      try {
        fcm.send(target.token(), target.platform(), title, body, data, expiresAt);
        sent++;
      } catch (FcmException e) {
        if (e.tokenInvalid()) {
          dead.add(target.token());
        } else {
          retryable = e;
        }
      }
    }
    // A token FCM refuses for good is not a reason to retry: the row is gone, and the next attempt
    // would find the same nothing.
    purge(dead);
    if (sent == 0 && retryable != null) {
      throw retryable;
    }
    return sent;
  }

  private void purge(List<String> tokens) {
    if (tokens.isEmpty()) {
      return;
    }
    long removed =
        QuarkusTransaction.requiringNew().call(() -> deviceRepository.deleteByTokens(tokens));
    LOG.infof("Purged %d push device(s) FCM no longer knows", removed);
  }
}
