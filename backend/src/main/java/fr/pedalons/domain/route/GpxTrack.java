package fr.pedalons.domain.route;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import fr.pedalons.domain.common.BaseEntity;
import fr.pedalons.domain.common.NotNullableDbValue;
import fr.pedalons.domain.user.User;
import jakarta.persistence.*;
import java.io.Serializable;
import java.util.List;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.geolatte.geom.G2D;
import org.geolatte.geom.LineString;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.LazyGroup;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;

/**
 * Represents a GPX track associated with a route.
 * Stores both PostGIS geometry for spatial queries and JSONB track points for efficient frontend rendering.
 */
@Setter
@Getter
@Entity
@Table(
    name = "gpx_tracks",
    indexes = {@Index(name = "idx_gpx_tracks_route", columnList = "route_id")})
@NoArgsConstructor
public class GpxTrack extends BaseEntity {

  /**
   * The climb detector behind {@link #climbs}: bumped when a new one finds other climbs on the same
   * points, so that {@code ClimbsBackfill} detects those of the stored tracks again
   * (docs/LEDGER_*.md API-352). 1: vcyclist 6.17, which no longer drops a climb ridden ahead of a
   * stronger one. The partial index of {@code gpx_tracks} inlines it (V159).
   */
  public static final short CLIMBS_VERSION = 1;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "route_id", nullable = false)
  private Route route;

  @Column(name = "name", nullable = false, length = 250)
  protected String name;

  @Column(name = "geometry", columnDefinition = "geometry(LineString,4326)", nullable = false)
  private LineString<G2D> geometry;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "track_points", columnDefinition = "jsonb", nullable = false)
  private List<TrackPoint> trackPoints;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "climbs", columnDefinition = "jsonb", nullable = false)
  private List<ClimbData> climbs;

  /**
   * The {@link #CLIMBS_VERSION} that detected {@link #climbs}, set with them; null for a detector
   * older than the column.
   */
  @Setter(AccessLevel.NONE)
  @Column(name = "climbs_version")
  private @Nullable Short climbsVersion;

  @Column(name = "distance", nullable = false)
  @NotNullableDbValue
  private Float distance;

  @Column(name = "elevation_gain", nullable = false)
  @NotNullableDbValue
  private Float elevationGain;

  @Column(name = "elevation_loss", nullable = false)
  @NotNullableDbValue
  private Float elevationLoss;

  /**
   * Editing state of the planner, read by the edit page only (docs/LEDGER_*.md WEB-100). Lazy: up
   * to a few MB, and every path that loads the track must not pay for it.
   */
  @Basic(fetch = FetchType.LAZY)
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "planner_state", columnDefinition = "jsonb")
  private @Nullable PlannerStateDocument plannerState;

  /**
   * Surface along the track (docs/LEDGER_*.md WEB-100, C1b), computed in the background after the
   * save. Lazy, in a group of its own: reading it must not load the planner state, nor the other
   * way. Read through projections ({@code GpxTrackRepository#findSurfaces}).
   */
  @Basic(fetch = FetchType.LAZY)
  @LazyGroup("surfaces")
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "surfaces", columnDefinition = "jsonb")
  private @Nullable TrackSurfaceDocument surfaces;

  /**
   * The street edges osm-route-details matched along the track (docs/LEDGER_*.md API-198, lot 1),
   * written by the HD catch-up and the backfill of the team routes, in the same transaction as the
   * profile. Null until one has run. Lazy, in a group of its own: up to a few hundred kB, nothing
   * on the read paths of a route may load it. Read and written through {@code GpxTrackRepository}.
   */
  @Basic(fetch = FetchType.LAZY)
  @LazyGroup("edges")
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "network_edges", columnDefinition = "jsonb")
  private @Nullable NetworkEdgesDocument networkEdges;

  /**
   * The named passes, saddles and peaks along the track (docs/LEDGER_*.md API-281), which name its
   * climbs on read. Written at import and by the HD catch-up, then by {@code NamedFeaturesBackfill};
   * null until one has run. <b>Eager on purpose</b>: it is read with every route detail (the climbs
   * are named from it, there), beside the track points that weigh far more, so a lazy column would
   * only add a query per route. At most a few dozen objects, 500 at the very most.
   */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "named_features", columnDefinition = "jsonb")
  private @Nullable NamedFeaturesDocument namedFeatures;

  /**
   * The track as its source produced it (docs/LEDGER_*.md API-149): 2D, neither resampled nor
   * simplified, the same trace as {@link #geometry}. Written with every replacement of the track,
   * never by what only changes the elevations (the HD catch-up). Null when not known (a row that
   * predates the column): readers fall back on {@link #trackPoints}. Lazy, in a group of its own
   * like {@link #surfaces}; never exposed by the API.
   */
  @Basic(fetch = FetchType.LAZY)
  @LazyGroup("raw")
  @Column(name = "raw_geometry", columnDefinition = "geometry(LineString,4326)")
  private @Nullable LineString<G2D> rawGeometry;

  public GpxTrack(
      User createdBy,
      String name,
      LineString<G2D> geometry,
      List<TrackPoint> trackPoints,
      List<ClimbData> climbs,
      float distance,
      float elevationGain,
      float elevationLoss) {
    super(createdBy);
    this.name = name;
    this.geometry = geometry;
    this.trackPoints = trackPoints;
    this.climbs = climbs;
    this.climbsVersion = CLIMBS_VERSION;
    this.distance = distance;
    this.elevationGain = elevationGain;
    this.elevationLoss = elevationLoss;
  }

  /** Sets climbs just detected, hence by the current detector. */
  public void setClimbs(List<ClimbData> climbs) {
    this.climbs = climbs;
    this.climbsVersion = CLIMBS_VERSION;
  }

  /**
   * Simplified track point for frontend rendering.
   * Stored as JSONB for efficient queries and minimal data transfer.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record TrackPoint(
      double lat,
      double lng,
      double ele, // Elevation in meters
      double dist // Cumulative distance from start in meters
      ) implements Serializable {}
}
