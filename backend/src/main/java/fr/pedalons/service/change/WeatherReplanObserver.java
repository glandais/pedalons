package fr.pedalons.service.change;

import fr.pedalons.domain.gpx.GpxPreview;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.enums.Status;
import fr.pedalons.service.limits.PlanLimits;
import fr.pedalons.service.publication.PublicationEndCalculator;
import fr.pedalons.service.publication.PublicationEndCalculator.RouteUsers;
import fr.pedalons.service.weather.WeatherDemandWake;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

/**
 * The Illimitée plan's fast lane (docs/LEDGER_*.md API-240, API-242): asks for the weather to be
 * planned as soon as the emitter's transaction commits, instead of at the planner's next pass.
 * The plan is checked here ({@link PlanLimits#immediateWeather}); {@link WeatherDemandWake} does
 * the work after the commit, and does nothing on a rollback. The planner itself drops what is not
 * published or out of its horizon, so passing every id is correct.
 */
@ApplicationScoped
public class WeatherReplanObserver {

  @Inject EntityManager entityManager;
  @Inject PlanLimits planLimits;
  @Inject WeatherDemandWake weatherDemandWake;
  @Inject PublicationEndCalculator publicationEndCalculator;

  void onChange(@Observes ContentChange change) {
    switch (change.type()) {
      case RIDE -> onRide(change);
      case TRIP -> onTrip(change);
      case ROUTE -> onRoute(change);
      case PREVIEW -> onPreview(change);
    }
  }

  /**
   * Only the natures that can move a forecast point replan: a WEATHER or THUMBNAIL signal (the
   * result of the replanning itself) would otherwise loop weather, wake-up, fetch, WEATHER.
   */
  private static boolean replans(ContentChange change) {
    return change.hasAny(
        ChangeNature.CREATED, ChangeNature.EDITED, ChangeNature.STATUS, ChangeNature.RESTORED);
  }

  private void onRide(ContentChange change) {
    if (!replans(change)) {
      return;
    }
    Ride ride = entityManager.find(Ride.class, change.id());
    if (ride != null
        && !ride.isDeleted()
        && ride.getStatus() == Status.PUBLISHED
        && planLimits.immediateWeather(ride.getTeam())) {
      weatherDemandWake.rideAfterCommit(ride.getId());
    }
  }

  private void onTrip(ContentChange change) {
    if (!replans(change)) {
      return;
    }
    Trip trip = entityManager.find(Trip.class, change.id());
    if (trip != null
        && !trip.isDeleted()
        && trip.getStatus() == Status.PUBLISHED
        && planLimits.immediateWeather(trip.getTeam())) {
      weatherDemandWake.tripAfterCommit(trip.getId());
    }
  }

  /**
   * A route whose track changed (new GPX, HD write) or that appeared or disappeared: the rides and
   * trips that use it ask for their cells again. {@code usersIdsOf} leaves the deleted users out.
   */
  private void onRoute(ContentChange change) {
    if (!change.hasAny(
        ChangeNature.TRACK,
        ChangeNature.ELEVATION_HD,
        ChangeNature.DELETED,
        ChangeNature.RESTORED)) {
      return;
    }
    Route route = entityManager.find(Route.class, change.id());
    if (route != null && planLimits.immediateWeather(route.getTeam())) {
      RouteUsers users = publicationEndCalculator.usersIdsOf(route);
      weatherDemandWake.ridesAndTripsAfterCommit(users.rideIds(), users.tripIds());
    }
  }

  /**
   * The HD write of a dated GPX preview moves its forecast points between altitude bands; its
   * creator must organize or administer an Illimitée team of the domain.
   */
  private void onPreview(ContentChange change) {
    if (!change.has(ChangeNature.ELEVATION_HD)) {
      return;
    }
    GpxPreview preview = entityManager.find(GpxPreview.class, change.id());
    if (preview != null
        && preview.getDepartureAt() != null
        && planLimits.immediateWeather(
            preview.getCreatedBy().getId(), preview.getDomain().getId())) {
      weatherDemandWake.previewAfterCommit(preview.getId());
    }
  }
}
