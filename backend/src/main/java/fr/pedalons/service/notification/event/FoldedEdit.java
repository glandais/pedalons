package fr.pedalons.service.notification.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * A ride edit folded into a waiting {@code RIDE_UPDATED} event: who made it, when, and the ride as it
 * was just before (docs/LEDGER_*.md NOTIF-27).
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record FoldedEdit(@Nullable Long actorId, Instant at, RideUpdated before) {}
