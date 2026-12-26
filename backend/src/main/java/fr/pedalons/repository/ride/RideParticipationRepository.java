package fr.pedalons.repository.ride;

import static fr.pedalons.repository.common.MemberRouteVisibility.routeVisible;

import fr.pedalons.domain.ride.RideParticipation;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.repository.common.BaseRepository;
import fr.pedalons.repository.common.MemberRouteVisibility;
import fr.pedalons.repository.common.ParticipantPages;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.TypedQuery;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.hibernate.query.NativeQuery;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class RideParticipationRepository implements BaseRepository<RideParticipation> {

  public Optional<RideParticipation> findByUserAndGroup(Long userId, Long groupId) {
    return find("user.id = ?1 and rideGroup.id = ?2", userId, groupId).firstResultOptional();
  }

  /**
   * The group each of these rides has the given user registered in, in a single query.
   *
   * <p>This is the bulk form the list path needs. Resolving "am I registered?" row by row with
   * {@link #findByUserAndRide} costs one query per ride, so a page of 20 rides costs 20 queries;
   * here the whole page costs one, and it is served by {@code idx_ride_participations_user_group}
   * ({@code user_id, ride_group_id}).
   *
   * <p>Rides the user is not registered in are simply absent from the map. Scalars are selected
   * rather than entities so nothing enters the persistence context.
   *
   * @return ride id → group id; only for the ride ids that were asked for
   */
  public Map<Long, Long> findRegisteredGroupIdsByRideIds(Long userId, Collection<Long> rideIds) {
    if (rideIds.isEmpty()) {
      return Map.of();
    }
    List<Object[]> rows =
        getEntityManager()
            .createQuery(
                "select p.rideGroup.ride.id, p.rideGroup.id from RideParticipation p "
                    + "where p.user.id = :userId and p.rideGroup.ride.id in (:rideIds)",
                Object[].class)
            .setParameter("userId", userId)
            .setParameter("rideIds", rideIds)
            .getResultList();
    Map<Long, Long> byRide = new HashMap<>();
    for (Object[] row : rows) {
      // joinGroup forbids a second group on the same ride, but a stale row must not decide which
      // group wins arbitrarily on every request: the first one seen stays.
      byRide.putIfAbsent((Long) row[0], (Long) row[1]);
    }
    return byRide;
  }

  /**
   * The ride groups a user is registered in that leave within {@code [from, to)}, earliest first,
   * at most {@code limit} of them — in a single query, whatever their number.
   *
   * <p>Only on the given domain, on live teams the user is still a member of (leaving a team does
   * not remove a registration), on published, non-deleted rides — hidden by moderation only for
   * the team's moderators — and only groups that have something to load: their own route, as
   * long as the user can download it. A route the device download
   * ({@code DeviceRouteService.findRouteBySlug}) would refuse — deleted, DRAFT for a plain member,
   * hidden by moderation for a plain member — comes back as null (see {@link MemberRouteVisibility#routeVisible}), so
   * the group is left out and the caller never lists a slug that 404s.
   *
   * @param pinnedTeamId the team a pinned domain is restricted to; null for none
   * @param includeCancelled also the groups of a cancelled ride, for a device that says so on the
   *     row (« Annulé », docs/LEDGER_*.md API-194) rather than letting it vanish. For display only:
   *     the automatic sync ({@link #findGpsSyncTargets}) never takes a cancelled ride.
   */
  public List<RegisteredGroupRow> findUpcomingRegisteredGroups(
      Long domainId,
      Long userId,
      @Nullable Long pinnedTeamId,
      Instant from,
      Instant to,
      int limit,
      boolean includeCancelled) {
    String jpql =
        "select new fr.pedalons.repository.ride.RegisteredGroupRow("
            + " t.slug, r.slug, r.name, g.name, g.startAt, r.dateTime, r.timezone,"
            + " gr.id, gr.slug, gr.name, gr.distance, gr.elevationGain,"
            + " t.name, rsp.name, r.status, g.averageSpeed)"
            + " from RideParticipation p"
            + " join p.rideGroup g"
            + " join g.ride r"
            + " join r.team t"
            + " join UserTeam ut on ut.team = t and ut.user.id = :userId"
            + " left join g.route gr on "
            + routeVisible("gr")
            + " left join r.start rsp"
            + " where p.user.id = :userId"
            + " and t.domain.id = :domainId and t.deleted = false"
            + " and t.enableRides = true and t.enableRoutes = true"
            + " and r.deleted = false and r.status in (:rideStatuses)"
            + " and (r.moderationHiddenAt is null or ut.role in (:moderators))"
            + " and g.startAt >= :from and g.startAt < :to"
            + " and gr is not null"
            + (pinnedTeamId != null ? " and t.id = :pinnedTeamId" : "")
            + " order by g.startAt asc, g.sortOrder asc, g.id asc";
    TypedQuery<RegisteredGroupRow> query =
        getEntityManager()
            .createQuery(jpql, RegisteredGroupRow.class)
            .setParameter("userId", userId)
            .setParameter("domainId", domainId)
            .setParameter(
                "rideStatuses",
                includeCancelled
                    ? List.of(Status.PUBLISHED, Status.CANCELLED)
                    : List.of(Status.PUBLISHED))
            .setParameter("memberStatuses", List.of(Status.PUBLISHED, Status.CANCELLED))
            .setParameter("moderators", List.of(TeamRole.ORGANIZER, TeamRole.ADMIN))
            .setParameter("from", from)
            .setParameter("to", to)
            .setMaxResults(limit);
    if (pinnedTeamId != null) {
      query.setParameter("pinnedTeamId", pinnedTeamId);
    }
    return query.getResultList();
  }

  public Optional<RideParticipation> findByUserAndRide(Long userId, Long rideId) {
    return find("user.id = ?1 and rideGroup.ride.id = ?2", userId, rideId).firstResultOptional();
  }

  /**
   * For the automatic route sync (docs/LEDGER_*.md API-120): every registration of the domain whose
   * group leaves within {@code [from, to)}, paired with each GPS service connection of the
   * registered user that asked for the sync and does not wait for a reconnection — in a single
   * query, whatever their number.
   *
   * <p>The selection is <b>exactly that of {@link #findUpcomingRegisteredGroups}</b> (the upcoming
   * groups a device loads), only across all the users of the domain and as ids rather than slugs:
   * live teams the user is still a member of (leaving a team does not remove a registration),
   * published, non-deleted rides — hidden by moderation only for the team's moderators — and groups
   * that have a route of their own the user can download. Both share {@link
   * MemberRouteVisibility#routeVisible}: a route deleted, DRAFT or hidden by moderation for a plain
   * member comes back as null, so the group is left out and the route is never sent to that
   * member's service — and one that becomes so is removed from it. A change to either selection goes to both — and to the
   * trip stages' counterpart, {@code TripParticipationRepository.findGpsSyncStageTargets}, which
   * the planner reads beside this one.
   *
   * <p>No pinned team: a pin belongs to a host alias, and this runs outside any request.
   */
  public List<GpsSyncTargetRow> findGpsSyncTargets(Long domainId, Instant from, Instant to) {
    return getEntityManager()
        .createQuery(
            "select new fr.pedalons.repository.ride.GpsSyncTargetRow("
                + " c.id, c.serviceType, p.user.id, r.id, g.id, g.name, g.startAt, r.timezone,"
                + " gr.id, gr.name, u.language)"
                + " from RideParticipation p"
                + " join p.user u"
                + " join p.rideGroup g"
                + " join g.ride r"
                + " join r.team t"
                + " join UserTeam ut on ut.team = t and ut.user = p.user"
                + " join GpsServiceConnection c on c.user = p.user"
                + "   and c.autoSync = true and c.syncReconnectRequiredAt is null"
                + " left join g.route gr on "
                + routeVisible("gr")
                + " where t.domain.id = :domainId and t.deleted = false"
                + " and t.enableRides = true and t.enableRoutes = true"
                + " and r.deleted = false and r.status = :published"
                + " and (r.moderationHiddenAt is null or ut.role in (:moderators))"
                + " and g.startAt >= :from and g.startAt < :to"
                + " and gr is not null"
                + " order by c.id, g.startAt, r.id",
            GpsSyncTargetRow.class)
        .setParameter("domainId", domainId)
        .setParameter("published", Status.PUBLISHED)
        .setParameter("memberStatuses", List.of(Status.PUBLISHED, Status.CANCELLED))
        .setParameter("moderators", List.of(TeamRole.ORGANIZER, TeamRole.ADMIN))
        .setParameter("from", from)
        .setParameter("to", to)
        .getResultList();
  }

  /** Every ride a user signed up for, for the GDPR data export. */
  public List<RideParticipation> findByUser(Long domainId, Long userId) {
    return list(
        "user.id = ?2 and rideGroup.ride.team.domain.id = ?1 order by registeredAt",
        domainId,
        userId);
  }

  /**
   * The live users registered to any group of a ride who are still members of its team. Leaving
   * the team does not remove a registration, but it does end the right to hear about the ride.
   */
  public List<User> findRegisteredMemberUsers(Long rideId) {
    return getEntityManager()
        .createQuery(
            "select distinct u from RideParticipation p join p.user u"
                + " where p.rideGroup.ride.id = :rideId and u.deleted = false"
                + " and exists (select 1 from UserTeam ut"
                + " where ut.user = u and ut.team = p.rideGroup.ride.team)",
            User.class)
        .setParameter("rideId", rideId)
        .getResultList();
  }

  /** A registered rider of a ride, with the group they joined and when it leaves. */
  public record RegisteredStart(User user, Long groupId, Instant startAt, Instant registeredAt) {}

  /**
   * {@link #findRegisteredMemberUsers}, each with the group joined and its start — in a single
   * query, whatever the number of riders: what a notification needs to give each one the time of
   * their own group (docs/LEDGER_*.md NOTIF-13). One row per user: joinGroup forbids a second group
   * on the same ride, and a stale second row must not decide arbitrarily, so the first seen stays.
   */
  public List<RegisteredStart> findRegisteredMemberStarts(Long rideId) {
    return registeredMemberStarts(rideId, null, null);
  }

  /**
   * Who a message to the registered riders is for (docs/LEDGER_*.md NOTIF-33): as {@link
   * #findRegisteredMemberStarts}, among the groups that leave after {@code after}, or one of them.
   * The groups are filtered <em>before</em> the one-row-per-user choice: someone also registered in
   * a group that has left is still reached through the one that has not.
   *
   * @param groupId null for every group
   */
  public List<RegisteredStart> findMessageRecipients(
      Long rideId, @Nullable Long groupId, Instant after) {
    return registeredMemberStarts(rideId, groupId, after);
  }

  private List<RegisteredStart> registeredMemberStarts(
      Long rideId, @Nullable Long groupId, @Nullable Instant after) {
    TypedQuery<Object[]> query =
        getEntityManager()
            .createQuery(
                "select u, g.id, g.startAt, p.registeredAt from RideParticipation p join p.user u"
                    + " join p.rideGroup g"
                    + " where g.ride.id = :rideId and u.deleted = false"
                    + (groupId != null ? " and g.id = :groupId" : "")
                    + (after != null ? " and g.startAt > :after" : "")
                    + " and exists (select 1 from UserTeam ut"
                    + " where ut.user = u and ut.team = g.ride.team)"
                    + " order by g.sortOrder, g.id, p.id",
                Object[].class)
            .setParameter("rideId", rideId);
    if (groupId != null) {
      query.setParameter("groupId", groupId);
    }
    if (after != null) {
      query.setParameter("after", after);
    }
    Map<Long, RegisteredStart> byUser = new LinkedHashMap<>();
    for (Object[] row : query.getResultList()) {
      User user = (User) row[0];
      byUser.putIfAbsent(
          user.getId(),
          new RegisteredStart(user, (Long) row[1], (Instant) row[2], (Instant) row[3]));
    }
    return List.copyOf(byUser.values());
  }

  /**
   * One page of the people registered to a ride, or to one of its groups, in registration order.
   * Two queries (the page and its count), whatever the size of the ride. docs/LEDGER_*.md API-12.
   *
   * @param groupId {@code null} for every group of the ride
   * @param search matched against the display name, case-insensitively; blank for no filter
   */
  public PedalonsPage<User> findParticipants(
      Long rideId, @Nullable Long groupId, @Nullable String search, int page, int size) {
    StringBuilder where = new StringBuilder(" where p.rideGroup.ride.id = :rideId");
    Map<String, Object> params = new HashMap<>();
    params.put("rideId", rideId);
    if (groupId != null) {
      where.append(" and p.rideGroup.id = :groupId");
      params.put("groupId", groupId);
    }
    return ParticipantPages.find(
        getEntityManager(), "RideParticipation", where, params, search, page, size);
  }

  /** A group's registrations with their people, by name: the roll call, in one query. */
  public List<RideParticipation> findRollCall(Long groupId) {
    return getEntityManager()
        .createQuery(
            "select p from RideParticipation p join fetch p.user u"
                + " where p.rideGroup.id = :groupId and u.deleted = false"
                + " order by lower(u.displayName), u.id",
            RideParticipation.class)
        .setParameter("groupId", groupId)
        .getResultList();
  }

  /**
   * Locks these people's registrations to the end of the transaction, in id order: two writers of
   * the same names then wait for one another instead of deadlocking.
   */
  public void lockRegistrations(Long groupId, Collection<Long> userIds) {
    getEntityManager()
        .createNativeQuery(
            "select id from ride_participations"
                + " where ride_group_id = :groupId and user_id in (:userIds)"
                + " order by id for no key update")
        .setParameter("groupId", groupId)
        .setParameter("userIds", userIds)
        .getResultList();
  }

  /** Ticks these people of a group; who is ticked since {@code opensAt} keeps their first time. */
  public void markPresent(Long groupId, Collection<Long> userIds, Instant now, Instant opensAt) {
    if (userIds.isEmpty()) {
      return;
    }
    getEntityManager()
        .createQuery(
            "update RideParticipation p set p.presentAt = :now"
                + " where p.rideGroup.id = :groupId and p.user.id in"
                + " (select u.id from User u where u.id in (:userIds) and u.deleted = false)"
                + " and (p.presentAt is null or p.presentAt < :opensAt)")
        .setParameter("now", now)
        .setParameter("groupId", groupId)
        .setParameter("userIds", userIds)
        .setParameter("opensAt", opensAt)
        .executeUpdate();
  }

  public void markAbsent(Long groupId, Collection<Long> userIds) {
    if (userIds.isEmpty()) {
      return;
    }
    getEntityManager()
        .createQuery(
            "update RideParticipation p set p.presentAt = null"
                + " where p.rideGroup.id = :groupId and p.user.id in (:userIds)")
        .setParameter("groupId", groupId)
        .setParameter("userIds", userIds)
        .executeUpdate();
  }

  /**
   * Erases the ticks that must not be kept: of a group that left before {@code cutoff}, made before
   * the opening of a group moved since, or of a deleted account.
   *
   * @return how many were erased
   */
  public int erasePresence(Instant cutoff, Duration opensBefore) {
    return getEntityManager()
        .createNativeQuery(
            "update ride_participations p set present_at = null from ride_groups g"
                + " where p.ride_group_id = g.id and p.present_at is not null"
                + " and (g.start_at < :cutoff"
                + " or p.present_at < g.start_at - make_interval(secs => :opensBefore)"
                + " or exists (select 1 from users u where u.id = p.user_id and u.deleted))")
        .unwrap(NativeQuery.class)
        .addSynchronizedEntityClass(RideParticipation.class)
        .setParameter("cutoff", cutoff)
        .setParameter("opensBefore", (double) opensBefore.toSeconds())
        .executeUpdate();
  }
}
