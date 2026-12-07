package fr.pedalons.repository.ride;

import fr.pedalons.enums.GpsServiceType;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * One registration whose route a GPS service connection should hold, as ids and scalars: the
 * connection, the ride, the group, and the group's route, null when absent or deleted. Selected in a single query per domain — see {@link
 * RideParticipationRepository#findGpsSyncTargets} — and used by the automatic route sync
 * (docs/LEDGER_*.md API-120). The trip stages a member is registered for come apart, as {@code
 * GpsSyncStageTargetRow}: a stage has no group.
 *
 * @param userLanguage the member's language tag, null when they never chose one: the group's title in
 *     the name sent is written in it
 */
public record GpsSyncTargetRow(
    Long connectionId,
    GpsServiceType serviceType,
    Long userId,
    Long rideId,
    Long groupId,
    String groupName,
    Instant groupStartAt,
    String timezone,
    @Nullable Long groupRouteId,
    @Nullable String groupRouteName,
    @Nullable String userLanguage) {}
