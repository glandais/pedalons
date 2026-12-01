package fr.pedalons.service.change;

import fr.pedalons.domain.route.Route;
import fr.pedalons.repository.thumbnail.ThumbnailBackfillRepository;
import fr.pedalons.service.publication.PublicationEndCalculator;
import fr.pedalons.service.publication.PublicationEndCalculator.RouteUsers;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.ArrayList;
import java.util.List;

/**
 * Keeps the thumbnails of the rides and trips in step with their routes (docs/LEDGER_*.md
 * API-242): when a route's track changes (a new GPX or a redraw; the HD write leaves the 2D track
 * as it is, API-149), the entities that use it are put back behind the current drawing, and {@code ThumbnailBackfill} redraws them later
 * (most recent first, after its quiet delay, under its hourly ceiling). Nothing is drawn in the
 * route's transaction.
 *
 * <p>What the drawing reads ({@code ThumbnailService.draw}): a ride's thumbnail is drawn from its
 * <em>current</em> routes ({@code collectRideRoutes}: the ride's route, then its groups'), a trip's
 * from its route and its live stages', each with its tracks read at that moment. It does not look
 * at the route's {@code deleted} flag, so a deleted route is still drawn while a ride or trip
 * references it: DELETED and RESTORED are left out, each would cost one identical redraw of every
 * ride, past ones included, that ever used the route. To add back the day the drawing filters
 * deleted routes.
 */
@ApplicationScoped
public class UserThumbnailsObserver {

  @Inject EntityManager entityManager;
  @Inject PublicationEndCalculator publicationEndCalculator;
  @Inject ThumbnailBackfillRepository thumbnailBackfillRepository;

  void onChange(@Observes ContentChange change) {
    if (change.type() != ChangeType.ROUTE || !change.has(ChangeNature.TRACK)) {
      return;
    }
    Route route = entityManager.find(Route.class, change.id());
    if (route == null) {
      return;
    }
    RouteUsers users = publicationEndCalculator.usersIdsOf(route);
    List<Long> ids = new ArrayList<>(users.rideIds());
    ids.addAll(users.tripIds());
    if (!ids.isEmpty()) {
      thumbnailBackfillRepository.markBehind(ids);
    }
  }
}
