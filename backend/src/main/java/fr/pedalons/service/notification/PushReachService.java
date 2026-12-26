package fr.pedalons.service.notification;

import fr.pedalons.domain.notification.NotificationPreference;
import fr.pedalons.dto.notifications.response.PushReachDto;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.repository.notification.NotificationPreferenceRepository;
import fr.pedalons.repository.notification.NotificationTeamMuteRepository;
import fr.pedalons.repository.notification.PushDeviceRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * How many of some people a cancellation can reach by push (docs/LEDGER_*.md NOTIF-34): a device
 * registered and the push of {@code RIDE_CANCELLED} not turned off. A number only: nothing here is
 * stored or logged, and who is reachable never leaves this class.
 */
@ApplicationScoped
public class PushReachService {

  /** Under this many people no number is given. Written in the privacy policy. */
  static final int MIN_PEOPLE = 10;

  /**
   * The fewest people who must be reachable, and the fewest who must not be, for a number to be
   * given: « 60 of 60 » or « 59 of 60 » point at someone. Written in the privacy policy.
   */
  static final int MIN_EACH_SIDE = 3;

  @Inject NotificationChannels channels;
  @Inject PushDeviceRepository deviceRepository;
  @Inject NotificationPreferenceRepository preferenceRepository;
  @Inject NotificationTeamMuteRepository teamMuteRepository;

  /**
   * @param userIds the people the count is about, each once
   * @param mutedTeamId a team whose mute makes someone unreachable, null when mutes do not count —
   *     a cancellation reaches those who muted the team
   */
  public PushReachDto of(List<Long> userIds, @Nullable Long mutedTeamId) {
    int total = userIds.size();
    if (!channels.available().contains(NotificationChannel.PUSH)) {
      return new PushReachDto(false, total, null);
    }
    Set<Long> reachable = deviceRepository.findUserIdsWithDevice(userIds);
    NotificationType type = NotificationType.RIDE_CANCELLED;
    boolean byDefault = type.isEnabledByDefault(NotificationChannel.PUSH);
    Set<Long> turnedOff = new HashSet<>();
    Set<Long> turnedOn = new HashSet<>();
    for (NotificationPreference preference :
        preferenceRepository.findByTypeAndUsers(type, userIds)) {
      if (preference.getChannel() == NotificationChannel.PUSH) {
        (preference.isEnabled() ? turnedOn : turnedOff).add(preference.getUser().getId());
      }
    }
    reachable.removeIf(id -> turnedOff.contains(id) || (!byDefault && !turnedOn.contains(id)));
    if (mutedTeamId != null) {
      reachable.removeAll(teamMuteRepository.findMutedUserIds(mutedTeamId, userIds));
    }
    return new PushReachDto(true, total, shown(total, reachable.size()));
  }

  /** The number, or null when it could point at someone. */
  static @Nullable Integer shown(int total, int reachable) {
    boolean safe =
        total >= MIN_PEOPLE && reachable >= MIN_EACH_SIDE && total - reachable >= MIN_EACH_SIDE;
    return safe ? reachable : null;
  }
}
