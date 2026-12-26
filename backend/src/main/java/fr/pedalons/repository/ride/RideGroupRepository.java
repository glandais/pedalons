package fr.pedalons.repository.ride;

import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.enums.Practice;
import fr.pedalons.enums.Status;
import fr.pedalons.repository.common.BaseRepository;
import fr.pedalons.repository.common.MemberRouteVisibility;
import fr.pedalons.service.ride.RideDisplayFigures;
import fr.pedalons.service.timezone.EventTimezoneResolver;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class RideGroupRepository implements BaseRepository<RideGroup> {

  public Optional<RideGroup> findByIdAndRide(Long groupId, Long rideId) {
    return find("id = ?1 and ride.id = ?2", groupId, rideId).firstResultOptional();
  }

  /**
   * Locks the group's row against deletion until the transaction ends ({@code for key share}),
   * without touching it.
   *
   * @return false when the group is gone
   */
  public boolean lockForKeyShare(Long groupId) {
    return !getEntityManager()
        .createNativeQuery("select id from ride_groups where id = :id for key share")
        .setParameter("id", groupId)
        .getResultList()
        .isEmpty();
  }

  /** A group's name and start: what an agenda row says of the group the caller joined. */
  public record NameAndStart(String name, Instant startAt) {}

  /**
   * The names and starts of a set of groups, in one query.
   *
   * <p>Naming the group a user joined would otherwise mean reaching for {@code ride.getGroups()},
   * which loads every group and — through {@code getCurrentParticipants} — every participation of
   * every ride on the page. This projects the three scalars needed and hydrates nothing.
   *
   * <p>Group ids handed in here always come from the caller's own participations, themselves
   * restricted to rides a {@code PedalonsQuery} already returned, so this answers about nothing the
   * caller could not already see.
   *
   * @return group id → name and start, only for the ids that exist
   */
  public Map<Long, NameAndStart> findNamesAndStartsByIds(Collection<Long> groupIds) {
    if (groupIds.isEmpty()) {
      return Map.of();
    }
    List<Object[]> rows =
        getEntityManager()
            .createQuery(
                "select g.id, g.name, g.startAt from RideGroup g where g.id in (:ids)",
                Object[].class)
            .setParameter("ids", groupIds)
            .getResultList();
    Map<Long, NameAndStart> groups = new HashMap<>(rows.size());
    for (Object[] row : rows) {
      groups.put((Long) row[0], new NameAndStart((String) row[1], (Instant) row[2]));
    }
    return groups;
  }

  /** What the calendar needs of a ride's groups. */
  public record RideGroups(Instant firstStart, List<RideDisplayFigures.GroupRoute> routes) {}

  /**
   * Every group of a set of rides with its own route's figures, in one query — what {@link
   * RideDisplayFigures} needs where the groups are not loaded otherwise, the calendar
   * (docs/LEDGER_*.md API-178) —, with the ride's first departure (API-343). Scalars only: no group nor route enters the persistence context.
   *
   * <p>The ride ids come from a {@code PedalonsQuery} the caller already ran: this widens nothing.
   *
   * @return ride id → its first departure and its groups in sort order; a ride with no group is
   *     absent
   */
  public Map<Long, RideGroups> findGroupRoutesByRideIds(Collection<Long> rideIds) {
    if (rideIds.isEmpty()) {
      return Map.of();
    }
    List<Object[]> rows =
        getEntityManager()
            .createQuery(
                "select g.ride.id, g.id, r.id, r.distance, r.elevationGain, r.deleted, g.startAt"
                    + " from RideGroup g left join g.route r"
                    + " where g.ride.id in (:rideIds)"
                    + " order by g.ride.id, g.sortOrder, g.id",
                Object[].class)
            .setParameter("rideIds", rideIds)
            .getResultList();
    Map<Long, List<RideDisplayFigures.GroupRoute>> byRide = new HashMap<>();
    Map<Long, Instant> firstStarts = new HashMap<>();
    for (Object[] row : rows) {
      firstStarts.merge(
          (Long) row[0], (Instant) row[6], (one, other) -> one.isBefore(other) ? one : other);
      Long routeId = (Long) row[2];
      byRide
          .computeIfAbsent((Long) row[0], k -> new ArrayList<>())
          .add(
              new RideDisplayFigures.GroupRoute(
                  (Long) row[1],
                  routeId != null && !Boolean.TRUE.equals(row[5])
                      ? new RideDisplayFigures.RouteFigures(routeId, (Float) row[3], (Float) row[4])
                      : null));
    }
    Map<Long, RideGroups> groups = new HashMap<>();
    byRide.forEach(
        (rideId, routes) -> groups.put(rideId, new RideGroups(firstStarts.get(rideId), routes)));
    return groups;
  }

  /**
   * The scalars a {@code RideGroupDto} needs, for a set of groups, in one query.
   *
   * <p>Used for the group the caller joined on each row of a publication list (docs/LEDGER_*.md
   * API-4). Loading the {@code RideGroup} entities instead would hydrate one group per row plus its
   * (eager) route — the entity budget of the {@code …QueryCountTest} classes would see it. This
   * projects the group, its route's figures and its leader through left joins and hydrates nothing.
   *
   * <p>The ids come from the caller's own participations among rides a {@code PedalonsQuery}
   * already returned: this widens nothing.
   */
  public List<GroupRow> findGroupRows(Collection<Long> groupIds) {
    if (groupIds.isEmpty()) {
      return List.of();
    }
    List<Object[]> rows =
        getEntityManager()
            .createQuery(
                "select g.id, g.ride.id, g.name, g.startAt, g.averageSpeed, g.maxParticipants,"
                    + " g.sortOrder, r.id, r.slug, r.distance, r.elevationGain,"
                    + " l.id, l.displayName, l.avatarUrl,"
                    // What reads the group's own time back from its start (docs/LEDGER_*.md
                    // API-60): an implicit join of this one statement.
                    + " rd.dateTime, rd.timezone,"
                    // The route the group rides, for its estimated arrival (docs/LEDGER_*.md
                    // API-172): its own unless deleted — one more column of this one statement, no
                    // query of its own.
                    + " r.deleted,"
                    // Who is sent which route (docs/LEDGER_*.md API-164): what the automatic sync
                    // reads to decide, again columns of this one statement.
                    + " r.status, r.moderationHiddenAt,"
                    + " g.practice,"
                    // What the team lets show (docs/LEDGER_*.md API-237): size and capitaine are
                    // masked here, once, for the whole page — implicit join of this one statement.
                    + " rd.team.enableGroupCapacity, rd.team.enableGroupLeader"
                    + " from RideGroup g join g.ride rd left join g.route r left join g.leader l"
                    + " where g.id in (:ids)",
                Object[].class)
            .setParameter("ids", groupIds)
            .getResultList();
    return rows.stream()
        .map(row -> {
          boolean capacityOn = Boolean.TRUE.equals(row[20]);
          boolean leaderOn = Boolean.TRUE.equals(row[21]);
          return new GroupRow(
              (Long) row[0],
              (Long) row[1],
              (String) row[2],
              EventTimezoneResolver.ownTime(
                  (Instant) row[14], (Instant) row[3], ZoneId.of((String) row[15])),
              (Float) row[4],
              capacityOn ? (Integer) row[5] : null,
              (Integer) row[6],
              (Long) row[7],
              (String) row[8],
              (Float) row[9],
              (Float) row[10],
              leaderOn ? (Long) row[11] : null,
              leaderOn ? (String) row[12] : null,
              leaderOn ? (String) row[13] : null,
              (Instant) row[3],
              riddenDistance(row),
              syncedRouteId(row, false),
              syncedRouteId(row, true),
              (Practice) row[19]);
        })
        .toList();
  }

  /**
   * The route the automatic sync sends a member of the group's team, a moderator or not: its own
   * when visible to them — {@link MemberRouteVisibility#visible}, in Java.
   */
  private static @Nullable Long syncedRouteId(Object[] row, boolean moderator) {
    if (row[7] != null
        && MemberRouteVisibility.visible(
            Boolean.TRUE.equals(row[16]), (Status) row[17], (Instant) row[18], moderator)) {
      return (Long) row[7];
    }
    return null;
  }

  /** The length of the route a group rides: its own when live. */
  private static @Nullable Float riddenDistance(Object[] row) {
    return row[7] != null && !Boolean.TRUE.equals(row[16]) ? (Float) row[9] : null;
  }

  /**
   * One group as {@link #findGroupRows} projects it; the route and leader parts may be null. The
   * size and the leader are already masked by the team's switches (docs/LEDGER_*.md API-237). {@code
   * time} is the group's own wall time, read back from {@code startAt}. {@code riddenDistance} is
   * the length of the route the group rides — its own, a deleted one skipped — for its estimated
   * arrival; {@code distance} stays its own route's, as on the detail. The two synced
   * route ids are the one the automatic sync sends a plain member and a moderator ({@link
   * #syncedRouteId}).
   */
  public record GroupRow(
      Long id,
      Long rideId,
      String name,
      @Nullable LocalTime time,
      @Nullable Float averageSpeed,
      @Nullable Integer maxParticipants,
      int sortOrder,
      @Nullable Long routeId,
      @Nullable String routeSlug,
      @Nullable Float distance,
      @Nullable Float elevationGain,
      @Nullable Long leaderId,
      @Nullable String leaderDisplayName,
      @Nullable String leaderAvatarUrl,
      Instant startAt,
      @Nullable Float riddenDistance,
      @Nullable Long memberSyncedRouteId,
      @Nullable Long moderatorSyncedRouteId,
      @Nullable Practice practice) {

    /**
     * The route the automatic sync sends the caller for this group (docs/LEDGER_*.md API-164):
     * a moderator of the team is sent a draft or hidden route a plain member is not.
     */
    public @Nullable Long syncedRouteId(boolean moderator) {
      return moderator ? moderatorSyncedRouteId : memberSyncedRouteId;
    }
  }

  /** Ride groups a user created, for the GDPR data export. */
  public List<RideGroup> findByCreator(Long domainId, Long userId) {
    return list(
        "createdBy.id = ?2 and ride.team.domain.id = ?1 order by createdAt", domainId, userId);
  }
}
