package fr.pedalons.domain.gpx;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.domain.route.PlannerStateDocument;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ElevationState;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.LazyGroup;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;

/**
 * A GPX file uploaded through the GPX tools page, analysed but not attached to any team.
 *
 * <p>Standalone entity (hard delete, no {@code TeamEntity} hierarchy): a preview belongs to a
 * domain and a user, never to a team. It is purged after 30 days by {@code
 * GpxPreviewCleanupScheduler}.
 *
 * <p>{@code publicId} — and not the TSID — is what appears in URLs. TSIDs are sequential enough to
 * enumerate, and any authenticated user of the domain may open a preview by link, so the
 * identifier itself has to be unguessable.
 */
@Setter
@Getter
@Entity
@Table(
    name = "gpx_previews",
    indexes = {
      @Index(name = "idx_gpx_previews_public_id", columnList = "public_id", unique = true),
      @Index(name = "idx_gpx_previews_created_at", columnList = "created_at")
    })
@NoArgsConstructor
public class GpxPreview {

  @Id @Tsid private Long id;

  @Column(name = "public_id", nullable = false, unique = true)
  private UUID publicId;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "domain_id", nullable = false)
  private Domain domain;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "created_by_id", nullable = false)
  private User createdBy;

  @Column(name = "name", nullable = false, length = 250)
  private String name;

  @Column(name = "distance", nullable = false)
  private Float distance;

  @Column(name = "elevation_gain", nullable = false)
  private Float elevationGain;

  @Column(name = "elevation_loss", nullable = false)
  private Float elevationLoss;

  @Column(name = "hilliness", nullable = false)
  private Float hilliness;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "tracks", columnDefinition = "jsonb", nullable = false)
  private List<PreviewTrack> tracks;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "waypoints", columnDefinition = "jsonb", nullable = false)
  private List<PreviewWaypoint> waypoints;

  /**
   * The waypoints with their type, description and distance (docs/LEDGER_*.md WEB-100, C3c), valid
   * while its track revision is {@link #filesRevision}. The {@link #waypoints} column stays the
   * historical {@code (name, lat, lng)} one: the previous release reads it with a JSON reader that
   * fails on unknown properties. Read through {@link #readableWaypoints()}.
   */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "waypoint_details", columnDefinition = "jsonb")
  private @Nullable PreviewWaypointsDocument waypointDetails;

  /**
   * Whether a rendered map thumbnail (gpx-previews/{publicId}/thumbnail-light.png) was produced and
   * stored. Drives the Open Graph {@code og:image}: false previews fall back to the site default.
   */
  @Column(name = "has_thumbnail", nullable = false)
  private boolean hasThumbnail;

  /** Where the tracks are in that thumbnail; null without one, or drawn before version 4. */
  @Embedded private @Nullable TrackExtent trackExtent;

  /**
   * Whether the track was drawn in the planner (from points) rather than read from an imported GPX
   * file. Only a drawing counts against the planner quota when the preview becomes a route
   * (docs/LEDGER_*.md BILL-10). Previews that predate the column are false: their origin is unknown.
   */
  @Column(name = "drawn", nullable = false)
  private boolean drawn;

  /**
   * Where the stored profile stands (PENDING, HD or FAST); null means HD (docs/LEDGER_*.md API-131). Use
   * {@link ElevationState#orHd} to read it.
   */
  @Enumerated(EnumType.STRING)
  @Column(name = "elevation_state", length = 8)
  private @Nullable ElevationState elevationState;

  /**
   * The version of {@code GpxPipeline} that computed the stored HD profile, as {@code
   * Route#elevationPipeline} (docs/LEDGER_*.md API-150).
   */
  @Column(name = "elevation_pipeline")
  private @Nullable Short elevationPipeline;

  /**
   * Token of the track files ({@code gpx-previews/{publicId}/{filesRevision}/…}); null is the flat
   * layout of the existing previews. Every save of the track writes a new one; the HD catch-up (docs/LEDGER_*.md API-131) switches it.
   */
  @Column(name = "files_revision")
  private @Nullable Long filesRevision;

  /**
   * Editing state of the planner, read by its creator on the edit page only (docs/LEDGER_*.md WEB-100). Valid
   * while its track revision is {@link #filesRevision}. Lazy: up
   * to a few MB, and every path that loads the track must not pay for it.
   */
  @Basic(fetch = FetchType.LAZY)
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "planner_state", columnDefinition = "jsonb")
  private @Nullable PlannerStateDocument plannerState;

  /**
   * Surface along the tracks (docs/LEDGER_*.md WEB-100, C1b), valid while its revision is {@link
   * #filesRevision}. Lazy, in a group of its own, like {@link #plannerState}: read through
   * projections ({@code GpxPreviewRepository#findSurfaces}). Deliberately not a field of {@link
   * PreviewTrack}, which the JSONB reader of the previous release does not tolerate.
   */
  @Basic(fetch = FetchType.LAZY)
  @LazyGroup("surfaces")
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "surfaces", columnDefinition = "jsonb")
  private @Nullable PreviewSurfacesDocument surfaces;

  /**
   * When the track is ridden, the instant (docs/LEDGER_*.md API-153). Goes with {@link
   * #departureZone}; null when the person gave none. Read by the weather planner.
   */
  @Column(name = "departure_at")
  private @Nullable Instant departureAt;

  /** The IANA zone of the start of the track, in which {@link #departureAt} was entered. */
  @Column(name = "departure_zone", length = 64)
  private @Nullable String departureZone;

  /**
   * Average speed in km/h the person rides at; null when not given. Independent of the date, and
   * not of the track.
   */
  @Column(name = "average_speed")
  private @Nullable Float averageSpeed;

  /**
   * The tracks as their source produced them (docs/LEDGER_*.md API-149), valid while its revision
   * is {@link #filesRevision}. Lazy, in a group of its own like {@link #surfaces}; never exposed by
   * the API. Deliberately not a field of {@link PreviewTrack}, for the same reason. Read through
   * {@link #readableRawLines()}.
   */
  @Basic(fetch = FetchType.LAZY)
  @LazyGroup("raw")
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "raw_lines", columnDefinition = "jsonb")
  private @Nullable PreviewRawLinesDocument rawLines;

  /**
   * The named passes, saddles and peaks of the tracks (docs/LEDGER_*.md API-281), valid while its
   * revision is {@link #filesRevision}. Eager, like the tracks it is read with: it names their
   * climbs on every read. Never exposed by the API; read through {@link #readableNamedFeatures()}.
   */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "named_features", columnDefinition = "jsonb")
  private @Nullable PreviewNamedFeaturesDocument namedFeatures;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  @Version private Long version;

  public GpxPreview(
      UUID publicId,
      Domain domain,
      User createdBy,
      String name,
      float distance,
      float elevationGain,
      float elevationLoss,
      float hilliness,
      List<PreviewTrack> tracks,
      List<PreviewWaypoint> waypoints) {
    this.publicId = publicId;
    this.domain = domain;
    this.createdBy = createdBy;
    this.name = name;
    this.distance = distance;
    this.elevationGain = elevationGain;
    this.elevationLoss = elevationLoss;
    this.hilliness = hilliness;
    this.tracks = tracks;
    this.waypoints = waypoints;
  }

  /**
   * The waypoints as they stand: the typed document when it describes the current tracks, else the
   * historical column, every point then an imported INFO with no distance (an older preview, or one
   * saved by the previous release of a rolling deploy).
   */
  public List<PreviewWaypointDetail> readableWaypoints() {
    PreviewWaypointsDocument document = waypointDetails;
    if (document != null && filesRevision != null && document.trackRevision() == filesRevision) {
      return document.waypoints();
    }
    return waypoints.stream()
        .map(w ->
            new PreviewWaypointDetail(
                null, w.name(), w.lat(), w.lng(), "INFO", null, null, "IMPORTED"))
        .toList();
  }

  /**
   * The raw lines when they describe the current tracks, one per track; null when not known (a
   * preview that predates the column, or saved by the previous release of a rolling deploy):
   * readers then fall back on the track points.
   */
  public @Nullable List<String> readableRawLines() {
    PreviewRawLinesDocument document = rawLines;
    if (document != null
        && filesRevision != null
        && document.trackRevision() == filesRevision
        && document.lines().size() == tracks.size()) {
      return document.lines();
    }
    return null;
  }

  /**
   * The named features of each track, in order: the stored ones when they describe the current
   * tracks, empty lists otherwise (a preview that predates the column, or saved by the previous
   * release of a rolling deploy). Always one list per track.
   */
  public List<List<NamedFeaturesDocument.Feature>> readableNamedFeatures() {
    PreviewNamedFeaturesDocument document = namedFeatures;
    boolean current =
        document != null
            && filesRevision != null
            && document.trackRevision() == filesRevision
            && document.tracks().size() == tracks.size();
    List<List<NamedFeaturesDocument.Feature>> out = new ArrayList<>(tracks.size());
    for (int i = 0; i < tracks.size(); i++) {
      out.add(current ? NamedFeaturesDocument.usable(document.tracks().get(i)) : List.of());
    }
    return out;
  }

  /**
   * A computed track, stored as JSONB. No PostGIS geometry: previews are never queried spatially,
   * only rendered.
   */
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record PreviewTrack(
      String name,
      List<GpxTrack.TrackPoint> trackPoints,
      List<ClimbData> climbs,
      float distance,
      float elevationGain,
      float elevationLoss)
      implements Serializable {}

  // Unknown properties tolerated for the releases to come (this shape itself never grows: see
  // waypointDetails)
  @JsonIgnoreProperties(ignoreUnknown = true)
  public record PreviewWaypoint(String name, double lat, double lng) implements Serializable {}
}
