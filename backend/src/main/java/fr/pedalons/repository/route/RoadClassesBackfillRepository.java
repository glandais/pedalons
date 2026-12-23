package fr.pedalons.repository.route;

import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.TrackSurfaceDocument;
import fr.pedalons.infrastructure.hibernate.JsonbMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The native queries of {@code RoadClassesBackfill} (docs/LEDGER_*.md API-337): the tracks of team
 * routes whose surface document has no road classes. Neither domain nor query context: a system job
 * across the domains, by id. The first two conditions on {@code surfaces} are the predicate of the
 * partial index {@code gpx_tracks_road_classes_missing} (V144).
 */
@ApplicationScoped
public class RoadClassesBackfillRepository {

  /**
   * Live routes of live teams that are not {@code PENDING}: the HD catch-up of those writes the
   * document. A document without a surface has nothing to class.
   */
  private static final String CANDIDATES =
      """
        from gpx_tracks g
        join team_entities t on t.id = g.route_id
        join teams tm on tm.id = t.team_id
       where g.surfaces->>'status' = 'ok' and g.surfaces->>'roadClasses' is null
         and t.entity_type = 2 and t.deleted = false and tm.deleted = false
         and (t.elevation_state is null or t.elevation_state <> 'PENDING')
      """;

  @Inject EntityManager entityManager;

  /** What the backfill needs of a track, read together: its points and its surface document. */
  public record Stored(List<GpxTrack.TrackPoint> points, TrackSurfaceDocument surfaces) {}

  /** The ids of the tracks to fill, most recent route first. */
  public List<Long> findCandidates(int limit) {
    @SuppressWarnings("unchecked")
    List<Object> rows =
        entityManager
            .createNativeQuery(
                "select g.id " + CANDIDATES + " order by t.created_at desc, g.id limit :limit",
                Object.class)
            .setParameter("limit", limit)
            .getResultList();
    return rows.stream().map(id -> ((Number) id).longValue()).toList();
  }

  /** The track as stored; null when it is gone, or lost its surface meanwhile. */
  public @Nullable Stored find(long trackId) {
    List<Object[]> rows =
        entityManager
            .createQuery(
                "select t.trackPoints, t.surfaces from GpxTrack t where t.id = :id", Object[].class)
            .setParameter("id", trackId)
            .getResultList();
    if (rows.isEmpty() || rows.getFirst()[0] == null || rows.getFirst()[1] == null) {
      return null;
    }
    @SuppressWarnings("unchecked")
    List<GpxTrack.TrackPoint> points = (List<GpxTrack.TrackPoint>) rows.getFirst()[0];
    return new Stored(points, (TrackSurfaceDocument) rows.getFirst()[1]);
  }

  /**
   * Stores {@code filled} in place of {@code read}, unless the track has another document by now: a
   * save or an HD catch-up made meanwhile wins, and is taken again if it has no classes either.
   *
   * @return whether the row was written
   */
  public boolean write(long trackId, TrackSurfaceDocument read, TrackSurfaceDocument filled) {
    return entityManager
            .createNativeStatement(
                """
                update gpx_tracks
                   set surfaces = cast(:doc as jsonb)
                 where id = :id
                   and surfaces->>'roadClasses' is null
                   and surfaces->'computedAt' = cast(:read as jsonb)->'computedAt'
                """)
            .setParameter("doc", JsonbMapper.INSTANCE.toString(filled))
            .setParameter("id", trackId)
            .setParameter("read", JsonbMapper.INSTANCE.toString(read))
            .execute()
        > 0;
  }

  /** How many tracks the backfill still has to fill, on the filters of {@link #findCandidates}. */
  public int remaining() {
    return ((Number)
            entityManager
                .createNativeQuery("select count(*) " + CANDIDATES, Object.class)
                .getSingleResult())
        .intValue();
  }
}
