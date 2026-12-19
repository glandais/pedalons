package fr.pedalons.service.security;

import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.team.Team;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.service.ride.RideAccessChecker;
import fr.pedalons.service.trip.TripAccessChecker;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.jboss.logging.Logger;

@ApplicationScoped
public class SecurityVerifier {

  private static final Logger LOG = Logger.getLogger(SecurityVerifier.class);

  @Inject Instance<AccessChecker> accessCheckers;

  @Inject PedalonsQueryContext pedalonsContext;

  final Map<EntityType, AccessChecker> accessCheckerMap = new EnumMap<>(EntityType.class);

  @PostConstruct
  void init() {
    accessCheckers.forEach(
        accessChecker -> accessCheckerMap.put(accessChecker.getType(), accessChecker));
  }

  AccessChecker getAccessChecker(EntityType type) {
    AccessChecker accessChecker = accessCheckerMap.get(type);
    if (accessChecker == null) {
      LOG.infov("No AccessChecker for " + type);
      throw new ForbiddenException();
    }
    return accessChecker;
  }

  public void verifyAccess(EntityType entityType, ActionType action, List<Object> params) {
    if (!hasAccess(entityType, action, params)) {
      throw new ForbiddenException();
    }
  }

  /** As {@link #verifyAccess}, answering instead of throwing: for a field shown to some callers. */
  public boolean canAccess(EntityType entityType, ActionType action, List<Object> params) {
    return hasAccess(entityType, action, params);
  }

  protected boolean hasAccess(EntityType entityType, ActionType action, List<Object> params) {
    if (pedalonsContext.isPlatformAdmin()) {
      // The bypass stops at a module the team switched off: what is created there would be hidden
      // at once by the listing queries, from the platform admin too (docs/LEDGER_*.md API-290).
      return action != ActionType.CREATE || moduleAllowsCreation(entityType, params);
    }
    AccessChecker accessChecker = getAccessChecker(entityType);
    return accessChecker.hasRights(action, params);
  }

  /** Whether the module of {@code entityType} is on for the team named by the first parameter. */
  private boolean moduleAllowsCreation(EntityType entityType, List<Object> params) {
    Team team =
        switch (entityType) {
          case RIDE, TRIP, POST, ROUTE, RIDE_TEMPLATE, AD ->
              pedalonsContext.getContext(params).team();
          default -> null;
        };
    if (team == null) {
      return true;
    }
    return switch (entityType) {
      case RIDE, RIDE_TEMPLATE -> RideAccessChecker.isEnabled(team);
      case TRIP -> TripAccessChecker.isEnabled(team);
      case POST -> team.isEnablePosts();
      case ROUTE -> team.isEnableRoutes();
      case AD -> team.isEnableAds();
      default -> true;
    };
  }
}
