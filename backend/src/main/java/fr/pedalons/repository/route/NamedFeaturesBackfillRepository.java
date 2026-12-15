package fr.pedalons.repository.route;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.infrastructure.hibernate.JsonbMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.List;

/**
 * The native queries of {@code NamedFeaturesBackfill} (docs/LEDGER_*.md API-281): the tracks of
 * team routes with no named-features document, or an older one. Neither domain nor query context:
 * a system job across the domains, by id. The version is inlined in the SQL, like the predicate of
 * the partial index {@code gpx_tracks_named_features_behind} (V129) it must match.
 */
@ApplicationScoped
public class NamedFeaturesBackfillRepository {

  @Inject EntityManager entityManager;

  /** A track the backfill may fill: its id, its route's and its name (for the logs). */
  public record Candidate(long trackId, long routeId, String name) {}

  /**
   * Tracks of live routes of live teams that are not {@code PENDING} ({@code HD}, {@code FAST} or
   * without a state), with no document or an older one, most recent route first. A {@code PENDING}
   * route awaits its HD catch-up, which writes the document; a {@code FAST} one gave that catch-up
   * up for good and is filled here, named features being served by a {@code fast} call. A track
   * marked {@code error} or {@code too_short} at the current version is not picked again.
   */
  public List<Candidate> findCandidates(int limit) {
    @SuppressWarnings("unchecked")
    List<Object[]> rows =
        entityManager
            .createNativeQuery(
                inline(
                    """
                    select g.id, g.route_id, g.name
                      from gpx_tracks g
                      join team_entities t on t.id = g.route_id
                      join teams tm on tm.id = t.team_id
                     where t.entity_type = 2 and t.deleted = false and tm.deleted = false
                       and (t.elevation_state is null or t.elevation_state <> 'PENDING')
                       and (g.named_features is null
                            or (g.named_features->>'v')::int < {version})
                     order by t.created_at desc, g.id
                     limit :limit
                    """),
                Object[].class)
            .setParameter("limit", limit)
            .getResultList();
    return rows.stream()
        .map(r ->
            new Candidate(
                ((Number) r[0]).longValue(),
                ((Number) r[1]).longValue(),
                r[2] == null ? "" : r[2].toString()))
        .toList();
  }

  /** The stored points of a track, a projection that reads nothing else of the row. */
  @SuppressWarnings("unchecked")
  public List<GpxTrack.TrackPoint> points(long trackId) {
    List<Object> rows =
        entityManager
            .createQuery("select t.trackPoints from GpxTrack t where t.id = :id", Object.class)
            .setParameter("id", trackId)
            .getResultList();
    return rows.isEmpty() ? List.of() : (List<GpxTrack.TrackPoint>) rows.getFirst();
  }

  /** The stored climbs of a track, detected on its stored points; none when it is gone. */
  @SuppressWarnings("unchecked")
  public List<ClimbData> climbs(long trackId) {
    List<Object> rows =
        entityManager
            .createQuery("select t.climbs from GpxTrack t where t.id = :id", Object.class)
            .setParameter("id", trackId)
            .getResultList();
    return rows.isEmpty() || rows.getFirst() == null
        ? List.of()
        : (List<ClimbData>) rows.getFirst();
  }

  /**
   * Stores {@code document}, unless the track has a current one by now: a save or an HD catch-up
   * made meanwhile wins. A track replaced meanwhile is a row less, not an error.
   *
   * @return whether the row was written
   */
  public boolean write(long trackId, NamedFeaturesDocument document) {
    return entityManager
            .createNativeStatement(
                """
                update gpx_tracks
                   set named_features = cast(:doc as jsonb)
                 where id = :id
                   and (named_features is null or (named_features->>'v')::int < :version)
                """)
            .setParameter("doc", JsonbMapper.INSTANCE.toString(document))
            .setParameter("id", trackId)
            .setParameter("version", NamedFeaturesDocument.VERSION)
            .execute()
        > 0;
  }

  /** How many tracks the backfill still has to fill, on the filters of {@link #findCandidates}. */
  public int remaining() {
    return ((Number)
            entityManager
                .createNativeQuery(
                    inline(
                        """
                        select count(*)
                          from gpx_tracks g
                          join team_entities t on t.id = g.route_id
                          join teams tm on tm.id = t.team_id
                         where t.entity_type = 2 and t.deleted = false and tm.deleted = false
                           and (t.elevation_state is null or t.elevation_state <> 'PENDING')
                           and (g.named_features is null
                                or (g.named_features->>'v')::int < {version})
                        """),
                    Object.class)
                .getSingleResult())
        .intValue();
  }

  private static String inline(String sql) {
    return sql.replace("{version}", String.valueOf(NamedFeaturesDocument.VERSION));
  }
}
