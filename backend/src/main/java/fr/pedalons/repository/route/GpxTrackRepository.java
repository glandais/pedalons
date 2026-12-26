package fr.pedalons.repository.route;

import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.NetworkEdgesDocument;
import fr.pedalons.domain.route.PlannerStateDocument;
import fr.pedalons.domain.route.TrackSurfaceDocument;
import fr.pedalons.infrastructure.hibernate.JsonbMapper;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.geolatte.geom.G2D;
import org.geolatte.geom.LineString;
import org.jspecify.annotations.Nullable;

/**
 * Direct reads of the GPX tracks, for what must not go through {@code Route#getTracks()}: loading
 * that collection reads every track's {@code track_points} JSON, which the weather only needs on a
 * cache miss.
 *
 * <p>No domain filter: callers come with routes they already resolved through a ride.
 */
@ApplicationScoped
public class GpxTrackRepository implements PanacheRepository<GpxTrack> {

  /**
   * Track ids per route, ascending — the order the weather chains a multi-track route in. One
   * query for all the routes, without the track points.
   */
  public Map<Long, List<Long>> findIdsByRouteIds(Collection<Long> routeIds) {
    if (routeIds.isEmpty()) {
      return Map.of();
    }
    Map<Long, List<Long>> ids = new HashMap<>();
    getEntityManager()
        .createQuery(
            "select t.route.id, t.id from GpxTrack t where t.route.id in :routeIds"
                + " order by t.route.id, t.id",
            Object[].class)
        .setParameter("routeIds", routeIds)
        .getResultList()
        .forEach(
            row -> ids.computeIfAbsent((Long) row[0], k -> new ArrayList<>()).add((Long) row[1]));
    return ids;
  }

  /**
   * A track as the weather's route-sample cache knows it: its id and its {@code @Version}, which
   * the in-place HD recompute bumps ({@code GpxProcessingService#applyRecompute}, docs/LEDGER_*.md
   * API-241).
   */
  public record TrackRevision(long id, long version) {}

  /**
   * As {@link #findIdsByRouteIds}, with each track's version: the key of the weather's samples of a
   * route. One query for all the routes, without the track points.
   */
  public Map<Long, List<TrackRevision>> findRevisionsByRouteIds(Collection<Long> routeIds) {
    if (routeIds.isEmpty()) {
      return Map.of();
    }
    Map<Long, List<TrackRevision>> revisions = new HashMap<>();
    getEntityManager()
        .createQuery(
            "select t.route.id, t.id, t.version from GpxTrack t where t.route.id in :routeIds"
                + " order by t.route.id, t.id",
            Object[].class)
        .setParameter("routeIds", routeIds)
        .getResultList()
        .forEach(row ->
            revisions
                .computeIfAbsent((Long) row[0], k -> new ArrayList<>())
                .add(new TrackRevision((Long) row[1], (Long) row[2])));
    return revisions;
  }

  /**
   * The points of some tracks, in id order: a projection, so no {@link GpxTrack} joins the session.
   * As managed entities, their points were compared again before every later query of the weather's
   * planning pass (docs/LEDGER_*.md API-315).
   */
  public List<TrackPoints> findPointsByIds(Collection<Long> ids) {
    if (ids.isEmpty()) {
      return List.of();
    }
    return getEntityManager()
        .createQuery(
            "select t.id, t.trackPoints from GpxTrack t where t.id in :ids order by t.id",
            Object[].class)
        .setParameter("ids", ids)
        .getResultList()
        .stream()
        .map(row -> new TrackPoints((Long) row[0], castPoints(row[1])))
        .toList();
  }

  /**
   * The planner state column of each track of a route, in id order: a projection, so no {@code
   * track_points} is read (docs/LEDGER_*.md WEB-100). A track without state is a null element.
   */
  public List<@Nullable PlannerStateDocument> findPlannerStates(Long routeId) {
    return getEntityManager()
        .createQuery(
            "select t.plannerState from GpxTrack t where t.route.id = :routeId order by t.id",
            PlannerStateDocument.class)
        .setParameter("routeId", routeId)
        .getResultList();
  }

  /** A track's id and its points, read without the rest of the row. */
  public record TrackPoints(Long trackId, List<GpxTrack.TrackPoint> points) {}

  /**
   * The points of each track of a route, in id order: a projection, so no planner state is read
   * (docs/LEDGER_*.md WEB-100, C1b).
   */
  public List<TrackPoints> findPoints(Long routeId) {
    return getEntityManager()
        .createQuery(
            "select t.id, t.trackPoints from GpxTrack t where t.route.id = :routeId order by t.id",
            Object[].class)
        .setParameter("routeId", routeId)
        .getResultList()
        .stream()
        .map(row -> new TrackPoints((Long) row[0], castPoints(row[1])))
        .toList();
  }

  @SuppressWarnings("unchecked")
  private static List<GpxTrack.TrackPoint> castPoints(Object points) {
    return (List<GpxTrack.TrackPoint>) points;
  }

  /**
   * The surface documents of a route's tracks by track id, tracks without one left out: a
   * projection, so neither the points nor the planner state are read (docs/LEDGER_*.md WEB-100,
   * C1b).
   */
  public Map<Long, TrackSurfaceDocument> findSurfaces(Long routeId) {
    Map<Long, TrackSurfaceDocument> out = new HashMap<>();
    getEntityManager()
        .createQuery(
            "select t.id, t.surfaces from GpxTrack t where t.route.id = :routeId order by t.id",
            Object[].class)
        .setParameter("routeId", routeId)
        .getResultList()
        .forEach(row -> {
          if (row[1] != null) {
            out.put((Long) row[0], (TrackSurfaceDocument) row[1]);
          }
        });
    return out;
  }

  /**
   * As {@link #findSurfaces(Long)}, for a batch of routes: one query whatever their number, keyed
   * by route id then track id. Routes without any stored document are absent.
   */
  public Map<Long, Map<Long, TrackSurfaceDocument>> findSurfacesByRouteIds(
      Collection<Long> routeIds) {
    if (routeIds.isEmpty()) {
      return Map.of();
    }
    Map<Long, Map<Long, TrackSurfaceDocument>> out = new HashMap<>();
    getEntityManager()
        .createQuery(
            "select t.route.id, t.id, t.surfaces from GpxTrack t where t.route.id in :routeIds",
            Object[].class)
        .setParameter("routeIds", routeIds)
        .getResultList()
        .forEach(row -> {
          if (row[2] != null) {
            out.computeIfAbsent((Long) row[0], k -> new HashMap<>())
                .put((Long) row[1], (TrackSurfaceDocument) row[2]);
          }
        });
    return out;
  }

  /**
   * Stores the surface of a track, with no read of the row (its points are not needed). Native
   * with a cast of the serialized document, which leaves nothing to the binding of a JSON type in
   * an update.
   */
  public void updateSurfaces(Long trackId, TrackSurfaceDocument surfaces) {
    getEntityManager()
        .createNativeStatement(
            "update gpx_tracks set surfaces = cast(:doc as jsonb) where id = :id")
        .setParameter("doc", JsonbMapper.INSTANCE.toString(surfaces))
        .setParameter("id", trackId)
        .execute();
  }

  /**
   * Stores the street edges of a track, with no read of the row, as {@link #updateSurfaces} does
   * (docs/LEDGER_*.md API-198, lot 1).
   */
  public void updateNetworkEdges(Long trackId, NetworkEdgesDocument document) {
    getEntityManager()
        .createNativeStatement(
            "update gpx_tracks set network_edges = cast(:doc as jsonb) where id = :id")
        .setParameter("doc", JsonbMapper.INSTANCE.toString(document))
        .setParameter("id", trackId)
        .execute();
  }

  /**
   * The street edges documents of a route's tracks by track id, tracks without one left out: a
   * projection that reads neither the points nor the other lazy columns. For the tests and for the
   * team graph (lot 3).
   */
  public Map<Long, NetworkEdgesDocument> findNetworkEdges(Long routeId) {
    Map<Long, NetworkEdgesDocument> out = new HashMap<>();
    getEntityManager()
        .createQuery(
            "select t.id, t.networkEdges from GpxTrack t where t.route.id = :routeId order by t.id",
            Object[].class)
        .setParameter("routeId", routeId)
        .getResultList()
        .forEach(row -> {
          if (row[1] != null) {
            out.put((Long) row[0], (NetworkEdgesDocument) row[1]);
          }
        });
    return out;
  }

  /**
   * What a track's document says of itself, without reading it: its version and the revision it was
   * computed for, both null when the track has none.
   */
  public record NetworkEdgesHead(Long trackId, @Nullable Integer version, @Nullable Long revision) {

    /** Whether the track has a document of {@code version} for {@code revision}. */
    public boolean isCurrent(int version, long revision) {
      return this.version != null
          && this.version == version
          && this.revision != null
          && this.revision == revision;
    }
  }

  /** The head of the document of each track of a route, in id order: a native projection. */
  public List<NetworkEdgesHead> findNetworkEdgesHeads(Long routeId) {
    List<Object[]> rows =
        getEntityManager()
            .createNativeQuery(
                "select id, (network_edges->>'v')::int, (network_edges->>'rev')::bigint"
                    + " from gpx_tracks where route_id = :routeId order by id",
                Object[].class)
            .setParameter("routeId", routeId)
            .getResultList();
    return rows.stream()
        .map(r ->
            new NetworkEdgesHead(
                ((Number) r[0]).longValue(),
                r[1] == null ? null : ((Number) r[1]).intValue(),
                r[2] == null ? null : ((Number) r[2]).longValue()))
        .toList();
  }

  /**
   * What a track says of its street edges document and of its raw line, without reading either (the
   * offer of the retouch, docs/plans/archive/2026-11-24-retouche-parcours-lot7c.md §4.2): the version and
   * the revision of the document, its status, and the raw line's number of points and length on the
   * sphere, in metres (the engine's haversine, to a millionth). Null where the column is.
   */
  public record RetouchHead(
      Long trackId,
      @Nullable Integer version,
      @Nullable Long revision,
      @Nullable String status,
      boolean hasDocument,
      int rawPoints,
      double rawLengthM,
      long documentBytes) {

    public boolean hasRaw() {
      return rawPoints > 0;
    }
  }

  /** The retouch head of each track of a route, in id order: a native projection. */
  public List<RetouchHead> findRetouchHeads(Long routeId) {
    List<Object[]> rows =
        getEntityManager()
            .createNativeQuery(
                "select id, (network_edges->>'v')::int, (network_edges->>'rev')::bigint,"
                    + " network_edges->>'status', network_edges is not null,"
                    + " coalesce(ST_NPoints(raw_geometry), 0),"
                    + " coalesce(ST_Length(raw_geometry::geography, false), 0),"
                    + " coalesce(pg_column_size(network_edges), 0)"
                    + " from gpx_tracks where route_id = :routeId order by id",
                Object[].class)
            .setParameter("routeId", routeId)
            .getResultList();
    return rows.stream()
        .map(r ->
            new RetouchHead(
                ((Number) r[0]).longValue(),
                r[1] == null ? null : ((Number) r[1]).intValue(),
                r[2] == null ? null : ((Number) r[2]).longValue(),
                (String) r[3],
                Boolean.TRUE.equals(r[4]),
                ((Number) r[5]).intValue(),
                ((Number) r[6]).doubleValue(),
                ((Number) r[7]).longValue()))
        .toList();
  }

  /** The raw line of a track and its street edges document as stored, for the retouch. */
  public record RetouchSource(@Nullable LineString<G2D> raw, @Nullable String document) {}

  /**
   * The raw line and the {@code network_edges} text of a track, read for one retouch: two
   * projections that leave every other lazy column alone. The text is the jsonb as the database
   * prints it (one line), the very text the nightly deposit sends.
   */
  public RetouchSource findRetouchSource(Long trackId) {
    List<Object> raw =
        getEntityManager()
            .createQuery("select t.rawGeometry from GpxTrack t where t.id = :id", Object.class)
            .setParameter("id", trackId)
            .getResultList();
    List<String> text =
        getEntityManager()
            .createNativeQuery(
                "select network_edges::text from gpx_tracks where id = :id", String.class)
            .setParameter("id", trackId)
            .getResultList();
    @SuppressWarnings("unchecked")
    LineString<G2D> line = raw.isEmpty() ? null : (LineString<G2D>) raw.getFirst();
    return new RetouchSource(line, text.isEmpty() ? null : text.getFirst());
  }

  /** A track's id and its number of stored points, without reading them. */
  public record TrackSize(Long trackId, int points) {}

  /**
   * The id and the number of stored points of each track of a route, in id order: a native
   * projection, so neither the points nor any lazy column are loaded (docs/LEDGER_*.md API-149,
   * phase D).
   */
  public List<TrackSize> findSizes(Long routeId) {
    List<Object[]> rows =
        getEntityManager()
            .createNativeQuery(
                "select id, jsonb_array_length(track_points) from gpx_tracks"
                    + " where route_id = :routeId order by id",
                Object[].class)
            .setParameter("routeId", routeId)
            .getResultList();
    return rows.stream()
        .map(r -> new TrackSize(((Number) r[0]).longValue(), ((Number) r[1]).intValue()))
        .toList();
  }

  /**
   * Writes a track's raw line unless it has one by now (docs/LEDGER_*.md API-149, phase D): a save
   * writes the line of the track it puts, and that one wins.
   *
   * @return whether the row was written
   */
  public boolean fillRawGeometry(Long trackId, LineString<G2D> raw) {
    return getEntityManager()
            .createStatement(
                "update GpxTrack t set t.rawGeometry = :raw"
                    + " where t.id = :id and t.rawGeometry is null")
            .setParameter("raw", raw)
            .setParameter("id", trackId)
            .execute()
        > 0;
  }
}
