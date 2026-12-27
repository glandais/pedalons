package fr.pedalons.repository.route;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.infrastructure.hibernate.JsonbMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The queries of {@code ClimbsBackfill} (docs/LEDGER_*.md API-352): the tracks whose climbs come
 * from an earlier detector. Neither domain nor query context: a system job across the domains, by
 * id. The version is inlined in the SQL, like the predicate of the partial index {@code
 * gpx_tracks_climbs_behind} (V159) it must match.
 */
@ApplicationScoped
public class ClimbsBackfillRepository {

  @Inject EntityManager entityManager;

  /** What a track stores of its profile. */
  public record Stored(List<GpxTrack.TrackPoint> points, List<ClimbData> climbs) {}

  /** Tracks of live routes of live teams behind the current detector, most recent route first. */
  public List<Long> findCandidates(int limit) {
    return entityManager
        .createNativeQuery(
            """
            select g.id
              from gpx_tracks g
              join team_entities t on t.id = g.route_id
              join teams tm on tm.id = t.team_id
             where t.entity_type = 2 and t.deleted = false and tm.deleted = false
               and (g.climbs_version is null or g.climbs_version < {version})
             order by t.created_at desc, g.id
             limit :limit
            """
                .replace("{version}", String.valueOf(GpxTrack.CLIMBS_VERSION)),
            Long.class)
        .setParameter("limit", limit)
        .getResultList();
  }

  /** The points and climbs of a track, nothing else of the row; null when it is gone. */
  @SuppressWarnings("unchecked")
  public @Nullable Stored find(long trackId) {
    List<Object[]> rows =
        entityManager
            .createQuery(
                "select t.trackPoints, t.climbs from GpxTrack t where t.id = :id", Object[].class)
            .setParameter("id", trackId)
            .getResultList();
    if (rows.isEmpty()) {
      return null;
    }
    Object[] row = rows.getFirst();
    return new Stored((List<GpxTrack.TrackPoint>) row[0], (List<ClimbData>) row[1]);
  }

  /** Marks the climbs of a track as those of the current detector, which finds the same. */
  public boolean confirm(long trackId) {
    return entityManager
            .createNativeStatement(
                """
                update gpx_tracks set climbs_version = :version
                 where id = :id and (climbs_version is null or climbs_version < :version)
                """)
            .setParameter("id", trackId)
            .setParameter("version", GpxTrack.CLIMBS_VERSION)
            .execute()
        > 0;
  }

  /**
   * Stores other climbs, unless the track has current ones by now: a save or an HD catch-up made
   * meanwhile wins. The places of the named features were kept near the ends of the <b>earlier</b>
   * climbs (docs/LEDGER_*.md API-282), so the document goes back to version 0: it still names what
   * it can, and {@code NamedFeaturesBackfill} asks for it again.
   *
   * @return whether the row was written
   */
  public boolean replace(long trackId, List<ClimbData> climbs) {
    return entityManager
            .createNativeStatement(
                """
                update gpx_tracks
                   set climbs = cast(:climbs as jsonb),
                       climbs_version = :version,
                       named_features = jsonb_set(named_features, '{v}', '0')
                 where id = :id and (climbs_version is null or climbs_version < :version)
                """)
            .setParameter("climbs", JsonbMapper.INSTANCE.toString(climbs))
            .setParameter("id", trackId)
            .setParameter("version", GpxTrack.CLIMBS_VERSION)
            .execute()
        > 0;
  }
}
