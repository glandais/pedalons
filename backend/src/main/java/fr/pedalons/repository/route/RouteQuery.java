package fr.pedalons.repository.route;

import fr.pedalons.enums.*;
import fr.pedalons.repository.common.TeamEntityQueryInterface;
import fr.pedalons.service.team.request.MinRole;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import lombok.Builder;
import org.jspecify.annotations.Nullable;

@Builder
public record RouteQuery(
    Long domainId,
    @Nullable Long userId,
    @Nullable Set<Long> teamIds,
    @Nullable Long pinnedTeamId,
    @Nullable Long id,
    @Nullable String slug,
    @Nullable String search,
    @Nullable Instant from,
    @Nullable Instant to,
    @Nullable Instant updatedSince,
    @Nullable MinRole minRole,
    int page,
    int size,
    // Route-specific filters
    @Nullable Float minDistance,
    @Nullable Float maxDistance,
    @Nullable Float minElevationGain,
    @Nullable Float maxElevationGain,
    @Nullable Hilliness hilliness,
    // Any of these (docs/LEDGER_*.md API-232); null or empty for no filter
    @Nullable List<SurfaceType> surfaceTypes,
    @Nullable WindDirection windDirection,
    @Nullable Double nearLat,
    @Nullable Double nearLon,
    @Nullable Double nearRadius,
    @Nullable NearType nearType,
    // Tagged with any of these (plan D6); team lists only, null or empty for no filter
    @Nullable Set<Long> tagIds,
    // Sorting
    @Nullable RouteSortBy sortBy,
    @Nullable SortDirection sortDir,
    // The slug of a ride of the route's team left out of LAST_USED (docs/LEDGER_*.md WEB-260)
    @Nullable String lastUsedExceptRide,
    boolean includeDeleted,
    boolean platformAdmin)
    implements TeamEntityQueryInterface {}
