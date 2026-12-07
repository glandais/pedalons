package fr.pedalons.service.common;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.NotificationSubjectType;
import fr.pedalons.enums.ReportStatus;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.repository.moderation.ContentReportRepository;
import fr.pedalons.service.notification.NotificationService;
import fr.pedalons.service.security.PedalonsQueryContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * The steps every permanent deletion shares ({@code purge*} of the entity services): the entity must
 * be in the trash, it is locked, what points at it by a plain id or without a database cascade is
 * erased, then the row goes — with its assets, groups, stages and participations through the JPA
 * cascades, its tags through {@code @OnDelete}, and its stored files after commit through {@code
 * AssetRemoveListener}.
 *
 * <p>Never a bulk JPQL delete of the entity itself: only {@code em.remove} fires the cascades and
 * the listener. The test schema is Hibernate's, without the {@code on delete cascade} of Flyway, so
 * every child is removed explicitly here or by a mapping. Reports, the planner journal and the
 * biketeam migration map are kept on purpose (their replay re-creates a missing row like a
 * trashed one).
 */
@ApplicationScoped
public class TeamEntityPurgeService {

  private static final Logger LOG = Logger.getLogger(TeamEntityPurgeService.class);

  @Inject EntityManager em;
  @Inject ContentReportRepository contentReportRepository;
  @Inject NotificationService notificationService;
  @Inject PedalonsQueryContext pedalonsContext;

  /** Only an entity already in the trash can be erased. */
  @Transactional(Transactional.TxType.MANDATORY)
  public void requireDeleted(TeamEntity entity) {
    if (!entity.isDeleted()) {
      throw new ConflictException(ErrorCode.ENTITY_NOT_DELETED);
    }
  }

  /**
   * Locks the row and reloads it: the entity's {@code deleted} flag and moderation state are read
   * fresh, so a restore committed meanwhile gives {@code ENTITY_NOT_DELETED}. Hibernate's
   * PostgreSQL write lock is {@code for no key update}, which does not conflict with the {@code FOR
   * KEY SHARE} of a foreign-key insert; the native {@code for update} that follows does, so a
   * group on a route or a comment on the entity inserted meanwhile waits for the purge (or is
   * waited for) and the {@code DELETE} cannot fail on a foreign key.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void lock(TeamEntity entity) {
    em.refresh(entity, LockModeType.PESSIMISTIC_WRITE);
    em.createNativeQuery("select id from team_entities where id = :id for update", Long.class)
        .setParameter("id", entity.getId())
        .getResultList();
  }

  /**
   * Erases what hangs off the entities by an id with no cascade: open reports are closed (kept as
   * the record of decisions), notification events, comments (replies together, one statement) and
   * slug redirects.
   *
   * @param entityIds the entity and, for a trip, its stages
   * @param reportType the report type of the subject, null for a team page
   * @param payloadKey the key of the subject's id in notification payloads, null when it has no
   *     publication event
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void purgeSatellites(
      Team team,
      Collection<Long> entityIds,
      @Nullable ReportTargetType reportType,
      @Nullable String payloadKey,
      Long subjectId,
      Collection<Long> participationIds) {
    List<Long> commentIds =
        em.createQuery("select c.id from Comment c where c.teamEntity.id in :ids", Long.class)
            .setParameter("ids", entityIds)
            .getResultList();
    Instant now = Instant.now();
    if (reportType != null) {
      contentReportRepository.resolveOpen(
          team.getId(),
          reportType,
          List.of(subjectId),
          ReportStatus.REMOVED,
          pedalonsContext.getUser(),
          now);
    }
    contentReportRepository.resolveOpen(
        team.getId(),
        ReportTargetType.COMMENT,
        commentIds,
        ReportStatus.REMOVED,
        pedalonsContext.getUser(),
        now);
    List<Long> targetIds = new ArrayList<>(entityIds);
    targetIds.addAll(commentIds);
    notificationService.forgetSubject(
        team.getId(),
        payloadKey,
        subjectId,
        commentIds,
        participationIds,
        notificationSubjectType(reportType),
        slugsOf(team, subjectId),
        targetIds);
    // One statement: the self-FK on parent_id is checked at its end, so parents and replies go
    // together. Comments are not mapped from TeamEntity: the persistence context holds none.
    em.createNativeStatement("delete from comments where team_entity_id in (:ids)")
        .setParameter("ids", new ArrayList<>(entityIds))
        .execute();
    em.createStatement(
            "delete from TeamEntitySlugRedirect r where r.team.id = :teamId"
                + " and r.entityId in :ids")
        .setParameter("teamId", team.getId())
        .setParameter("ids", entityIds)
        .execute();
  }

  private static @Nullable String notificationSubjectType(@Nullable ReportTargetType type) {
    return switch (type) {
      case RIDE -> NotificationSubjectType.RIDE.name();
      case TRIP -> NotificationSubjectType.TRIP.name();
      case POST -> NotificationSubjectType.POST.name();
      case ROUTE -> NotificationSubjectType.ROUTE.name();
      case null, default -> null;
    };
  }

  /**
   * The entity's current slug and the old ones that still redirect to it, read before the
   * redirects go: what the events' {@code subject_slug} snapshot may hold. An old slug since taken
   * by another entity of the same type is left out, it names someone else's content now.
   */
  private List<String> slugsOf(Team team, Long entityId) {
    List<String> slugs =
        new ArrayList<>(
            em.createNativeQuery("select slug from team_entities where id = :id", String.class)
                .setParameter("id", entityId)
                .getResultList());
    slugs.addAll(
        em.createNativeQuery(
                "select r.old_slug from team_entity_slug_redirects r"
                    + " where r.team_id = :teamId and r.entity_id = :id"
                    + " and not exists (select 1 from team_entities e"
                    + " where e.team_id = r.team_id and e.entity_type = r.entity_type"
                    + " and e.slug = r.old_slug and e.id <> :id)",
                String.class)
            .setParameter("teamId", team.getId())
            .setParameter("id", entityId)
            .getResultList());
    return slugs;
  }

  /** Removes the row — cascades included — and flushes, so a foreign key failure surfaces here. */
  @Transactional(Transactional.TxType.MANDATORY)
  public void remove(TeamEntity entity, String kind) {
    Long id = entity.getId();
    em.remove(entity);
    em.flush();
    LOG.infov(
        "{0} {1} permanently deleted by user {2}",
        kind, TsidUtils.toString(id), pedalonsContext.getUserIdNullable());
  }

  /** {@code ad_contacts} has a foreign key to the ad and no {@code @OnDelete} mapping. */
  @Transactional(Transactional.TxType.MANDATORY)
  public void deleteAdContacts(Long adId) {
    em.createStatement("delete from AdContact c where c.ad.id = :id")
        .setParameter("id", adId)
        .execute();
  }

  /**
   * The manual-send records of a route (« one row per connection and route »). The copy stays at the
   * service, it is the member's. Automatic rows are left to the planner, which asks the worker to
   * remove the route at Garmin or Strava.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void deleteManualGpsSyncs(Long routeId) {
    em.createStatement(
            "delete from GpsRouteSync s where s.rideId is null and s.desiredRouteId = :id")
        .setParameter("id", routeId)
        .execute();
  }
}
