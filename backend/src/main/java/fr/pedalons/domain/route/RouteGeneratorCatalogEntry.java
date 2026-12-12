package fr.pedalons.domain.route;

import fr.pedalons.domain.team.Team;
import fr.pedalons.enums.CompassPoint;
import fr.pedalons.enums.RouteGeneratorType;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.jspecify.annotations.Nullable;

/**
 * One cell of the route generator's nightly catalog (docs/LEDGER_*.md API-207, lot 7, {@code
 * V118}): the loop kept for a team, a ride type, a distance band and a bearing, with what {@code
 * GeneratedRouteDto} carries. Written and deleted only by {@code RouteGeneratorCatalogJob}, read by
 * {@code RouteGeneratorCatalogService} for the team's members alone. Not a {@code BaseEntity}: no
 * author, no version, the pass replaces it whole.
 */
@Setter
@Getter
@Entity
@Table(
    name = "route_generator_catalog",
    indexes = {@Index(columnList = "prepared_at")},
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_route_generator_catalog_cell",
          columnNames = {"team_id", "ride_type", "distance_km", "bearing"})
    })
@NoArgsConstructor
public class RouteGeneratorCatalogEntry {

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "team_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private Team team;

  /** The team's domain, so that a read filters on it as every query does. */
  @Column(name = "domain_id", nullable = false)
  private Long domainId;

  @Enumerated(EnumType.STRING)
  @Column(name = "ride_type", nullable = false, length = 20)
  private RouteGeneratorType rideType;

  /** The distance band, in kilometres. */
  @Column(name = "distance_km", nullable = false)
  private int distanceKm;

  @Enumerated(EnumType.STRING)
  @Column(name = "bearing", nullable = false, length = 2)
  private CompassPoint bearing;

  /** The start the loop was generated from: a read refuses a row whose start has moved. */
  @Column(name = "start_lat", nullable = false)
  private double startLat;

  @Column(name = "start_lon", nullable = false)
  private double startLon;

  /** The seed of the generation kept. */
  @Column(name = "seed", nullable = false)
  private long seed;

  /** The cursor it was generated with. */
  @Column(name = "discovery", nullable = false)
  private double discovery;

  @Column(name = "polyline", nullable = false, columnDefinition = "text")
  private String polyline;

  @Column(name = "distance_m", nullable = false)
  private double distanceM;

  @Column(name = "ascent_m")
  private @Nullable Double ascentM;

  @Column(name = "descent_m")
  private @Nullable Double descentM;

  @Column(name = "bearing_deviation_deg")
  private @Nullable Double bearingDeviationDeg;

  @Column(name = "team_share", nullable = false)
  private double teamShare;

  @Column(name = "unpaved_share", nullable = false)
  private double unpavedShare;

  @Column(name = "unpaved_target")
  private @Nullable Double unpavedTarget;

  @Column(name = "unpaved_target_reached")
  private @Nullable Boolean unpavedTargetReached;

  @Column(name = "shared_m", nullable = false)
  private double sharedM;

  @Column(name = "crossings", nullable = false)
  private int crossings;

  @Column(name = "min_lon", nullable = false)
  private double minLon;

  @Column(name = "min_lat", nullable = false)
  private double minLat;

  @Column(name = "max_lon", nullable = false)
  private double maxLon;

  @Column(name = "max_lat", nullable = false)
  private double maxLat;

  @Column(name = "graph_id", columnDefinition = "text")
  private @Nullable String graphId;

  @Column(name = "prepared_at", nullable = false)
  private Instant preparedAt;
}
