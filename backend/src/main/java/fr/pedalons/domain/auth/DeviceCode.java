package fr.pedalons.domain.auth;

import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Duration;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

/**
 * Entity for device code OAuth flow (RFC 8628). Stores pending device authorizations for GPS
 * devices (Karoo, Garmin, etc.).
 */
@Setter
@Getter
@Entity
@Table(name = "device_codes")
@NoArgsConstructor
public class DeviceCode {

  /** Default interval of a new code, the one {@code POST /device} announces. */
  public static final int DEFAULT_POLL_INTERVAL_SECONDS = 5;

  /** What a {@code SLOW_DOWN} adds to the interval (RFC 8628 §3.5). */
  public static final int SLOW_DOWN_STEP_SECONDS = 5;

  @Id @Tsid private Long id;

  /** SHA-256 hash of the device code (secret used for polling). */
  @Column(name = "device_code_hash", nullable = false, unique = true, length = 100)
  private String deviceCodeHash;

  /** Human-readable code displayed on device (e.g., "ABC123"). */
  @Column(name = "user_code", nullable = false, unique = true, length = 10)
  private String userCode;

  /** Client identifier (e.g., "karoo", "garmin"). */
  @Column(name = "client_id", nullable = false, length = 50)
  private String clientId;

  /** Domain ID for multi-tenancy. */
  @Column(name = "domain_id", nullable = false)
  private Long domainId;

  /** User who authorized this device code. Null until authorization completes. */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id")
  private @Nullable User user;

  /** Whether the user has completed authorization. */
  @Column(name = "authorized", nullable = false)
  private boolean authorized = false;

  /** When this device code expires. */
  @Column(name = "expires_at", nullable = false)
  private Instant expiresAt;

  /**
   * Theoretical time of the next poll of {@code /token} (GCRA), null until the first poll
   * (docs/LEDGER_*.md AUD-27). See {@link #admitPoll}.
   */
  @Column(name = "next_poll_at")
  private @Nullable Instant nextPollAt;

  /**
   * Interval this code must keep between two polls, in seconds: the announced one, plus 5 for each
   * {@code SLOW_DOWN} (RFC 8628 §3.5).
   */
  @Column(name = "poll_interval_seconds", nullable = false)
  private int pollIntervalSeconds = DEFAULT_POLL_INTERVAL_SECONDS;

  /** When this device code was created. */
  @Column(name = "created_at", nullable = false)
  private Instant createdAt = Instant.now();

  public DeviceCode(
      String deviceCodeHash, String userCode, String clientId, Long domainId, Instant expiresAt) {
    this.deviceCodeHash = deviceCodeHash;
    this.userCode = userCode;
    this.clientId = clientId;
    this.domainId = domainId;
    this.expiresAt = expiresAt;
  }

  /** Mark this device code as authorized by the given user. */
  public void authorize(User user) {
    this.user = user;
    this.authorized = true;
  }

  /**
   * Whether a poll of {@code /token} at {@code now} keeps the pace (docs/LEDGER_*.md AUD-27). A
   * generic cell rate algorithm with a tolerance of one whole interval: a poll conforms when it
   * comes no earlier than one interval before its theoretical time, which then moves one interval
   * past {@code max(now, nextPollAt)}. A poll that comes earlier does not conform: the interval
   * grows by {@link #SLOW_DOWN_STEP_SECONDS} and the next theoretical time is two new intervals
   * from now, so that, the tolerance taken off, the next poll must wait one whole new interval
   * (one interval only would let the very next poll through, and a tight loop would hear one
   * {@code SLOW_DOWN} out of two).
   *
   * <p>The tolerance is not to be tightened into « at least one interval since the previous
   * poll »: the Garmin polls on a fixed-rate timer whose requests, relayed over Bluetooth, can
   * arrive less than one interval apart, and it ends the pairing on any error it does not know.
   * The grid of a GCRA does not drift, so jitter is absorbed, while a tight loop is caught at its
   * third poll.
   *
   * @return true when the poll conforms, false when the device must slow down
   */
  public boolean admitPoll(Instant now) {
    Duration interval = Duration.ofSeconds(pollIntervalSeconds);
    Instant theoretical = nextPollAt;
    if (theoretical == null || !now.isBefore(theoretical.minus(interval))) {
      Instant base = theoretical == null || now.isAfter(theoretical) ? now : theoretical;
      nextPollAt = base.plus(interval);
      return true;
    }
    pollIntervalSeconds += SLOW_DOWN_STEP_SECONDS;
    nextPollAt = now.plusSeconds(2L * pollIntervalSeconds);
    return false;
  }

  /** Check if this device code is still valid (not expired). */
  public boolean isValid() {
    return expiresAt.isAfter(Instant.now());
  }
}
