package fr.pedalons.repository.route;

import fr.pedalons.domain.route.RouteGeneratorCatalogEntry;
import fr.pedalons.domain.team.Team;
import fr.pedalons.enums.CompassPoint;
import fr.pedalons.enums.RouteGeneratorType;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * The route generator's nightly catalog (docs/LEDGER_*.md API-207, lot 7): what its pass reads of
 * the teams and writes, and what the read endpoint serves. Every read is bound to a team and to its
 * domain; every statement takes a fixed number of queries, whatever the number of teams or rows.
 */
@ApplicationScoped
public class RouteGeneratorCatalogRepository {

  @Inject EntityManager entityManager;

  /**
   * A team's usual start and how many of its live routes leave the road. {@code lat}/{@code lon}:
   * its default start place if it has one with a position, otherwise its location; both null when
   * it has neither.
   */
  public record TeamStart(long teamId, @Nullable Double lat, @Nullable Double lon, long offroad) {
    public boolean hasStart() {
      return lat != null && lon != null;
    }
  }

  /** Every team's start, by team id: one statement, whatever their number. */
  public Map<Long, TeamStart> starts() {
    List<Object[]> rows =
        entityManager
            .createNativeQuery(
                """
                select tm.id,
                       case when p.geometry is not null then ST_Y(p.geometry)
                            else ST_Y(tm.geometry) end,
                       case when p.geometry is not null then ST_X(p.geometry)
                            else ST_X(tm.geometry) end,
                       (select count(*) from team_entities te
                         where te.team_id = tm.id and te.entity_type = 2 and not te.deleted
                           and te.surface_type in ('GRAVEL', 'MTB'))
                  from teams tm
                  left join places p on p.id = tm.default_start_place_id
                """,
                Object[].class)
            .getResultList();
    Map<Long, TeamStart> out = new HashMap<>(rows.size() * 2);
    for (Object[] r : rows) {
      long id = ((Number) r[0]).longValue();
      out.put(
          id,
          new TeamStart(
              id,
              r[1] == null ? null : ((Number) r[1]).doubleValue(),
              r[2] == null ? null : ((Number) r[2]).doubleValue(),
              ((Number) r[3]).longValue()));
    }
    return out;
  }

  /**
   * The oldest row of each team that has any, by team id: a team absent from the map has
   * none. One statement, whatever the number of teams.
   */
  public Map<Long, Instant> oldestPreparedAt() {
    List<Object[]> rows =
        entityManager
            .createQuery(
                "select c.team.id, min(c.preparedAt) from RouteGeneratorCatalogEntry c"
                    + " group by c.team.id",
                Object[].class)
            .getResultList();
    Map<Long, Instant> out = new HashMap<>(rows.size() * 2);
    for (Object[] r : rows) {
      out.put(((Number) r[0]).longValue(), (Instant) r[1]);
    }
    return out;
  }

  /** The cells of a team for a ride type and a distance band, bound to the domain. One query. */
  public List<RouteGeneratorCatalogEntry> cells(
      long teamId, long domainId, RouteGeneratorType type, int distanceKm) {
    return entityManager
        .createQuery(
            "select c from RouteGeneratorCatalogEntry c"
                + " where c.team.id = :teamId and c.domainId = :domainId"
                + " and c.rideType = :type and c.distanceKm = :km",
            RouteGeneratorCatalogEntry.class)
        .setParameter("teamId", teamId)
        .setParameter("domainId", domainId)
        .setParameter("type", type)
        .setParameter("km", distanceKm)
        .getResultList();
  }

  /** Every row of a team, for the tests and the dry run. */
  public long count(long teamId) {
    return entityManager
        .createQuery(
            "select count(c) from RouteGeneratorCatalogEntry c where c.team.id = :teamId",
            Long.class)
        .setParameter("teamId", teamId)
        .getSingleResult();
  }

  /** Deletes one cell; call inside a transaction. */
  public void deleteCell(
      long teamId, RouteGeneratorType type, int distanceKm, CompassPoint bearing) {
    entityManager
        .createQuery(
            "delete from RouteGeneratorCatalogEntry c where c.team.id = :teamId"
                + " and c.rideType = :type and c.distanceKm = :km and c.bearing = :bearing")
        .setParameter("teamId", teamId)
        .setParameter("type", type)
        .setParameter("km", distanceKm)
        .setParameter("bearing", bearing)
        .executeUpdate();
  }

  /**
   * Deletes the cells of a team outside the ride types and bands the pass prepares for it now (a
   * team that no longer rides gravel, a band dropped from the configuration). Inside a transaction.
   */
  public void deleteOutside(
      long teamId, Collection<RouteGeneratorType> types, Collection<Integer> distancesKm) {
    entityManager
        .createQuery(
            "delete from RouteGeneratorCatalogEntry c where c.team.id = :teamId"
                + " and (c.rideType not in :types or c.distanceKm not in :kms)")
        .setParameter("teamId", teamId)
        .setParameter("types", types)
        .setParameter("kms", distancesKm)
        .executeUpdate();
  }

  /** Stores a new cell; delete the old one first ({@link #deleteCell}), in the same transaction. */
  public void insert(long teamId, RouteGeneratorCatalogEntry entry) {
    entry.setTeam(entityManager.getReference(Team.class, teamId));
    entityManager.persist(entry);
  }

  /**
   * Deletes the rows of the teams that are not in {@code served}, and every row prepared before
   * {@code cutoff}. Inside a transaction. Returns the rows deleted.
   */
  public int purge(Collection<Long> served, Instant cutoff) {
    if (served.isEmpty()) {
      return entityManager.createQuery("delete from RouteGeneratorCatalogEntry c").executeUpdate();
    }
    return entityManager
        .createQuery(
            "delete from RouteGeneratorCatalogEntry c"
                + " where c.preparedAt < :cutoff or c.team.id not in :served")
        .setParameter("cutoff", cutoff)
        .setParameter("served", served)
        .executeUpdate();
  }
}
