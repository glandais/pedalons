package fr.pedalons.domain.route;

import fr.pedalons.domain.common.NotNullableDbValue;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ElevationState;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.enums.WindDirection;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.jspecify.annotations.Nullable;

@Setter
@Getter
@Entity
@DiscriminatorValue("2")
@NoArgsConstructor
public class Route extends TeamEntity {

  @Column(name = "distance")
  @NotNullableDbValue
  private Float distance;

  @Column(name = "elevation_gain")
  @NotNullableDbValue
  private Float elevationGain;

  @Column(name = "hilliness")
  @NotNullableDbValue
  private Float hilliness;

  @Column(name = "elevation_loss")
  @NotNullableDbValue
  private Float elevationLoss;

  @Enumerated(EnumType.STRING)
  @Column(name = "surface_type", length = 20)
  @NotNullableDbValue
  private SurfaceType surfaceType;

  /**
   * "Ne pas utiliser pour générer des parcours" (docs/LEDGER_*.md API-198, lot 3): the roads of the
   * route do not feed the team's route generator unless another route rides them.
   */
  @Column(name = "excluded_from_generator")
  @NotNullableDbValue
  private boolean excludedFromGenerator = false;

  @Column(name = "`start`", columnDefinition = "geometry(Point,4326)")
  @NotNullableDbValue
  private Point<G2D> start;

  @Column(name = "`end`", columnDefinition = "geometry(Point,4326)")
  @NotNullableDbValue
  private Point<G2D> end;

  /**
   * The wind this route suits, as the sector it blows from: the route's mean bearing away from its
   * start ({@link fr.pedalons.service.route.WindEstimator}), so headwind out and tailwind home.
   */
  @Enumerated(EnumType.ORDINAL)
  @Column(name = "wind_direction", length = 20)
  @NotNullableDbValue
  private WindDirection windDirection;

  /**
   * Where the stored profile stands: PENDING, HD or FAST. Null means HD: a route computed before the column
   * existed, or saved by the previous release during a rolling deploy (docs/LEDGER_*.md API-131).
   * Use {@link ElevationState#orHd} to read it.
   */
  @Enumerated(EnumType.STRING)
  @Column(name = "elevation_state", length = 8)
  private @Nullable ElevationState elevationState;

  /**
   * The version of {@code GpxPipeline} that computed the stored HD profile (docs/LEDGER_*.md
   * API-150). Null: computed before the column, written by the previous release, a FAST save, a
   * synchronous HD save that had to fall back, or any HD write while the surface is off (it was not
   * asked for); to recompute. {@code Short} and not {@code Integer}: the column is a {@code
   * smallint}, and production validates the schema.
   */
  @Column(name = "elevation_pipeline")
  private @Nullable Short elevationPipeline;

  /**
   * The route this one was made as a variant of in the ride sheet (docs/LEDGER_*.md API-246). Plain
   * id, no association: nothing is loaded per row, and a dangling id (a purge in a test schema
   * without the foreign key) simply reads as no parent. Written at creation, then only by native
   * updates ({@code RouteRepository}), hence {@code updatable = false}: like {@code
   * thumbnailVersion}, a save of the entity loaded before a suspended GPX phase must not put the
   * old value back.
   */
  @Column(name = "derived_from_id", updatable = false)
  private @Nullable Long derivedFromId;

  /** Metres shared with {@link #derivedFromId}; read back capped at {@link #distance}. */
  @Column(name = "shared_with_parent_m", updatable = false)
  private @Nullable Float sharedWithParentM;

  /**
   * The ride this route was made for in the ride sheet: written once by the save of that ride, then
   * only by native updates ({@code RouteRepository#markCreatedForRide}), never rewritten.
   */
  @Column(name = "created_for_ride_id", updatable = false)
  private @Nullable Long createdForRideId;

  /**
   * The trip this route was made for in the trip sheet (docs/LEDGER_*.md API-301), under the same
   * rules; a route is made for a ride or for a trip, never both.
   */
  @Column(name = "created_for_trip_id", updatable = false)
  private @Nullable Long createdForTripId;

  // Ordered: the distances of the waypoints are cumulated over the tracks in this order
  // (docs/LEDGER_*.md WEB-100, C3c)
  @OneToMany(mappedBy = "route", cascade = CascadeType.ALL, orphanRemoval = true)
  @OrderBy("id")
  private List<GpxTrack> tracks = new ArrayList<>();

  @OneToMany(mappedBy = "route", cascade = CascadeType.ALL, orphanRemoval = true)
  private List<GpxWaypoint> waypoints = new ArrayList<>();

  public Route(
      User createdBy,
      Team team,
      String name,
      String slug,
      Visibility visibility,
      SurfaceType surfaceType) {
    super(createdBy, team, Instant.now(), name, slug, visibility);
    this.surfaceType = surfaceType;
  }

  public void addTrack(GpxTrack track) {
    tracks.add(track);
    track.setRoute(this);
  }

  public void addWaypoint(GpxWaypoint waypoint) {
    waypoints.add(waypoint);
    waypoint.setRoute(this);
  }

  /**
   * Removes a waypoint (orphan removal deletes the row). Waypoints are replaced one by one, never
   * by a clear and refill: a query between the two deletes the elements for good (HHH90032003).
   */
  public void removeWaypoint(GpxWaypoint waypoint) {
    waypoints.remove(waypoint);
  }

  @Override
  public EntityType getEntityType() {
    return EntityType.ROUTE;
  }
}
