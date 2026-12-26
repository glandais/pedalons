package fr.pedalons.repository.moderation;

import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.domain.moderation.ContentReport;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ReportReason;
import fr.pedalons.enums.ReportStatus;
import fr.pedalons.enums.ReportTargetType;
import io.hypersistence.tsid.TSID;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.LockModeType;
import jakarta.persistence.TypedQuery;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * Reports, and the moderation queues built from them.
 *
 * <p>Every queue read states its {@code domainId}: a report carries its own domain, and a queue
 * must never span two.
 */
@ApplicationScoped
public class ContentReportRepository implements PanacheRepository<ContentReport> {

  /** The statuses a decided report can have. */
  private static final List<ReportStatus> RESOLVED =
      List.of(ReportStatus.REMOVED, ReportStatus.DISMISSED);

  /** What a queue row shows, loaded with the report rather than per row. */
  private static final String FETCHES =
      "select r from ContentReport r join fetch r.team join fetch r.targetUser"
          + " left join fetch r.reporter";

  /**
   * Files a report unless this reporter already has one open on this target in this team, and
   * returns its id — empty when there was one. Reported in another team, or decided since, the
   * target can be reported again (docs/LEDGER_*.md MOD-7).
   *
   * <p>Native on purpose, like {@code NotificationEventRepository.insertIfAbsent}: a check followed
   * by a {@code persist} lets two identical requests at once (a double tap, a client retry) both pass
   * the check, and the second would fail on {@code uk_content_reports_open} inside the
   * caller's transaction. {@code ON CONFLICT DO NOTHING} makes the duplicate a no-op, race included.
   */
  public Optional<Long> insertIfAbsent(
      Long domainId,
      Long teamId,
      Long reporterId,
      ReportTargetType targetType,
      Long targetId,
      Long targetUserId,
      ReportReason reason,
      @Nullable String message,
      @Nullable String excerpt,
      byte @Nullable [] quote,
      boolean adminOnly,
      Instant now) {
    long id = TSID.Factory.getTsid().toLong();
    int inserted =
        getEntityManager()
            .createNativeStatement(
                """
                insert into content_reports
                  (id, domain_id, team_id, reporter_id, target_type, target_id, target_user_id,
                   reason, message, excerpt, quote, admin_only, status, created_at)
                values
                  (:id, :domainId, :teamId, :reporterId, :targetType, :targetId, :targetUserId,
                   :reason, cast(:message as varchar), cast(:excerpt as varchar),
                   cast(:quote as bytea), :adminOnly,
                   :status, :now)
                on conflict do nothing
                """)
            .setParameter("id", id)
            .setParameter("domainId", domainId)
            .setParameter("teamId", teamId)
            .setParameter("reporterId", reporterId)
            .setParameter("targetType", targetType.name())
            .setParameter("targetId", targetId)
            .setParameter("targetUserId", targetUserId)
            .setParameter("reason", reason.name())
            .setParameter("message", message)
            .setParameter("excerpt", excerpt)
            .setParameter("quote", quote, byte[].class)
            .setParameter("adminOnly", adminOnly)
            .setParameter("status", ReportStatus.OPEN.name())
            .setParameter("now", Timestamp.from(now))
            .execute();
    return inserted == 1 ? Optional.of(id) : Optional.empty();
  }

  /**
   * Whether a moderator removed this publication from the queue. Such a removal is a decision on
   * the reports, not an author's gesture: the {@code undelete*} of the services must not undo it.
   */
  public boolean isRemovedByModeration(Long targetId) {
    return count(
            "targetId = ?1 and targetType in ?2 and status = ?3",
            targetId,
            List.of(
                ReportTargetType.POST,
                ReportTargetType.AD,
                ReportTargetType.RIDE,
                ReportTargetType.TRIP,
                ReportTargetType.ROUTE),
            ReportStatus.REMOVED)
        > 0;
  }

  /**
   * Locks the row of a reported publication or comment ({@code SELECT … FOR UPDATE}) until the end
   * of the transaction, and reloads it. Taken before {@link #countOpenReporters}: two reports filed
   * at the same instant would otherwise each count the other's as not yet committed, and neither
   * would reach the threshold (docs/LEDGER_*.md MOD-3). A refresh rather than {@code lock()}: the
   * row may have been hidden by the report that held the lock, and a plain lock would fail its
   * version check where the refresh reads that state.
   */
  public void lockReported(Object target) {
    getEntityManager().refresh(target, LockModeType.PESSIMISTIC_WRITE);
  }

  /**
   * Whether every open report on this target in this team is for administrators only, in which case
   * organizers are not told of it (docs/LEDGER_*.md API-341).
   */
  public boolean areAllOpenAdminOnly(Long teamId, ReportTargetType targetType, Long targetId) {
    return count(
            "team.id = ?1 and targetType = ?2 and targetId = ?3 and status = ?4"
                + " and adminOnly = false",
            teamId,
            targetType,
            targetId,
            ReportStatus.OPEN)
        == 0;
  }

  /**
   * How many distinct members have an open report on this target — the auto-hide threshold. Not
   * those whose earlier report on it was dismissed: the moderators hear of the new one, but the same
   * few people cannot hide again what was just shown again (docs/LEDGER_*.md MOD-7).
   */
  public long countOpenReporters(Long domainId, ReportTargetType targetType, Long targetId) {
    return getEntityManager()
        .createQuery(
            "select count(distinct r.reporter.id) from ContentReport r where r.domain.id ="
                + " :domainId and r.targetType = :type and r.targetId = :targetId and r.status ="
                + " :open and not exists (select 1 from ContentReport d where d.reporter.id ="
                + " r.reporter.id and d.targetType = r.targetType and d.targetId = r.targetId and"
                + " d.status = :dismissed)",
            Long.class)
        .setParameter("dismissed", ReportStatus.DISMISSED)
        .setParameter("domainId", domainId)
        .setParameter("type", targetType)
        .setParameter("targetId", targetId)
        .setParameter("open", ReportStatus.OPEN)
        .getSingleResult();
  }

  /**
   * The oldest report still open on this target in this team. No domain id: a team belongs to one
   * domain, and the dispatcher has no request context (docs/LEDGER_*.md NOTIF-29).
   */
  public Optional<ContentReport> findFirstOpen(
      Long teamId, ReportTargetType targetType, Long targetId) {
    return find(
            "team.id = ?1 and targetType = ?2 and targetId = ?3 and status = ?4"
                + " order by createdAt, id",
            teamId,
            targetType,
            targetId,
            ReportStatus.OPEN)
        .firstResultOptional();
  }

  /**
   * Who has an open report on this target in this team — the reporters a coalesced burst of
   * {@code ContentReported} stands for, none of whom is told of their own report (docs/LEDGER_*.md
   * MOD-4). One query, whatever the size of the burst.
   */
  public Set<Long> findOpenReporterIds(Long teamId, ReportTargetType targetType, Long targetId) {
    return new HashSet<>(
        getEntityManager()
            .createQuery(
                "select distinct r.reporter.id from ContentReport r where r.team.id = :teamId"
                    + " and r.targetType = :type and r.targetId = :targetId"
                    + " and r.status = :open and r.reporter is not null",
                Long.class)
            .setParameter("teamId", teamId)
            .setParameter("type", targetType)
            .setParameter("targetId", targetId)
            .setParameter("open", ReportStatus.OPEN)
            .getResultList());
  }

  /**
   * Which of these targets this member reported — one query for a whole page, so a reporter stops
   * seeing what they reported.
   */
  public Set<Long> findReportedTargetIds(
      Long reporterId, ReportTargetType targetType, Collection<Long> targetIds) {
    if (targetIds.isEmpty()) {
      return Set.of();
    }
    return new HashSet<>(
        getEntityManager()
            .createQuery(
                "select r.targetId from ContentReport r where r.reporter.id = :reporterId"
                    + " and r.targetType = :type and r.targetId in (:ids)",
                Long.class)
            .setParameter("reporterId", reporterId)
            .setParameter("type", targetType)
            .setParameter("ids", targetIds)
            .getResultList());
  }

  /**
   * The open reports of one target, for a decision.
   *
   * @param teamId the team whose queue decides, or null for the platform queue
   * @param excludedTargetUserId a moderator never decides about themselves; null for none
   */
  public List<ContentReport> findOpenByTarget(
      Long domainId,
      @Nullable Long teamId,
      @Nullable Long excludedTargetUserId,
      ReportTargetType targetType,
      Long targetId,
      boolean includeAdminOnly) {
    return query(
            " and r.status = :open and r.targetType = :type and r.targetId = :targetId",
            " order by r.createdAt asc, r.id asc",
            domainId,
            teamId,
            excludedTargetUserId,
            includeAdminOnly)
        .setParameter("open", ReportStatus.OPEN)
        .setParameter("type", targetType)
        .setParameter("targetId", targetId)
        .getResultList();
  }

  /** Every open report of a queue, most recent first. A queue is short: no pagination. */
  public List<ContentReport> findOpen(
      Long domainId,
      @Nullable Long teamId,
      @Nullable Long excludedTargetUserId,
      boolean includeAdminOnly) {
    return query(
            " and r.status = :open",
            " order by r.createdAt desc, r.id desc",
            domainId,
            teamId,
            excludedTargetUserId,
            includeAdminOnly)
        .setParameter("open", ReportStatus.OPEN)
        .getResultList();
  }

  /**
   * How many targets of a queue wait for a decision — the number of items {@link #findOpen} groups
   * into, without loading a single report. Report targets are TSIDs, unique across target types,
   * so counting the distinct ids counts the items of a team's queue.
   */
  public long countOpenTargets(
      Long domainId, Long teamId, @Nullable Long excludedTargetUserId, boolean includeAdminOnly) {
    StringBuilder hql =
        new StringBuilder(
            "select count(distinct r.targetId) from ContentReport r where r.domain.id = :domainId"
                + " and r.team.id = :teamId and r.status = :open");
    if (!includeAdminOnly) {
      hql.append(" and r.adminOnly = false");
    }
    if (excludedTargetUserId != null) {
      hql.append(" and r.targetUser.id <> :excluded");
    }
    TypedQuery<Long> query =
        getEntityManager()
            .createQuery(hql.toString(), Long.class)
            .setParameter("domainId", domainId)
            .setParameter("teamId", teamId)
            .setParameter("open", ReportStatus.OPEN);
    if (excludedTargetUserId != null) {
      query.setParameter("excluded", excludedTargetUserId);
    }
    return query.getSingleResult();
  }

  /** The most recent open report of a team's queue, if any: one query, one row. */
  public Optional<ContentReport> findLatestOpen(
      Long domainId, Long teamId, @Nullable Long excludedTargetUserId, boolean includeAdminOnly) {
    return query(
            " and r.status = :open",
            " order by r.createdAt desc, r.id desc",
            domainId,
            teamId,
            excludedTargetUserId,
            includeAdminOnly)
        .setParameter("open", ReportStatus.OPEN)
        .setMaxResults(1)
        .getResultStream()
        .findFirst();
  }

  /**
   * The {@code limit} most recently decided targets of a queue, then every decided report of those
   * targets: two queries, however many reports each target gathered.
   */
  public List<ContentReport> findResolved(
      Long domainId,
      @Nullable Long teamId,
      @Nullable Long excludedTargetUserId,
      boolean includeAdminOnly,
      int limit) {
    StringBuilder targets =
        new StringBuilder(
            "select r.targetId from ContentReport r where r.domain.id = :domainId"
                + " and r.status in (:resolved)");
    if (teamId != null) {
      targets.append(" and r.team.id = :teamId");
    }
    if (excludedTargetUserId != null) {
      targets.append(" and r.targetUser.id <> :excluded");
    }
    if (!includeAdminOnly) {
      targets.append(" and r.adminOnly = false");
    }
    targets.append(" group by r.targetId order by max(r.resolvedAt) desc, r.targetId desc");
    TypedQuery<Long> targetQuery =
        getEntityManager()
            .createQuery(targets.toString(), Long.class)
            .setParameter("domainId", domainId)
            .setParameter("resolved", RESOLVED)
            .setMaxResults(limit);
    if (teamId != null) {
      targetQuery.setParameter("teamId", teamId);
    }
    if (excludedTargetUserId != null) {
      targetQuery.setParameter("excluded", excludedTargetUserId);
    }
    List<Long> targetIds = targetQuery.getResultList();
    if (targetIds.isEmpty()) {
      return List.of();
    }
    return query(
            " and r.status in (:resolved) and r.targetId in (:targetIds)",
            " order by r.resolvedAt desc, r.id desc",
            domainId,
            teamId,
            excludedTargetUserId,
            includeAdminOnly)
        .setParameter("resolved", RESOLVED)
        .setParameter("targetIds", targetIds)
        .getResultList();
  }

  private TypedQuery<ContentReport> query(
      String where,
      String order,
      Long domainId,
      @Nullable Long teamId,
      @Nullable Long excludedTargetUserId,
      boolean includeAdminOnly) {
    StringBuilder hql = new StringBuilder(FETCHES).append(" where r.domain.id = :domainId");
    if (teamId != null) {
      hql.append(" and r.team.id = :teamId");
    }
    if (excludedTargetUserId != null) {
      hql.append(" and r.targetUser.id <> :excluded");
    }
    if (!includeAdminOnly) {
      hql.append(" and r.adminOnly = false");
    }
    hql.append(where).append(order);
    TypedQuery<ContentReport> query =
        getEntityManager()
            .createQuery(hql.toString(), ContentReport.class)
            .setParameter("domainId", domainId);
    if (teamId != null) {
      query.setParameter("teamId", teamId);
    }
    if (excludedTargetUserId != null) {
      query.setParameter("excluded", excludedTargetUserId);
    }
    return query;
  }

  /** The publications a queue is about, in one query, deleted or not. */
  public List<TeamEntity> findTeamEntities(Long domainId, Collection<Long> ids) {
    if (ids.isEmpty()) {
      return List.of();
    }
    return getEntityManager()
        .createQuery(
            "select te from TeamEntity te where te.id in (:ids) and te.team.domain.id = :domainId",
            TeamEntity.class)
        .setParameter("ids", ids)
        .setParameter("domainId", domainId)
        .getResultList();
  }

  /** One reported publication of a team, deleted or not. */
  public Optional<TeamEntity> findTeamEntity(Long teamId, Long id) {
    return getEntityManager()
        .createQuery(
            "select te from TeamEntity te where te.id = :id and te.team.id = :teamId",
            TeamEntity.class)
        .setParameter("id", id)
        .setParameter("teamId", teamId)
        .getResultStream()
        .findFirst();
  }

  /**
   * Closes the open reports of several targets of a team at once — the replies a removed comment
   * took with it.
   */
  public int resolveOpen(
      Long teamId,
      ReportTargetType targetType,
      Collection<Long> targetIds,
      ReportStatus status,
      User resolvedBy,
      Instant resolvedAt) {
    if (targetIds.isEmpty()) {
      return 0;
    }
    return getEntityManager()
        .createStatement(
            "update ContentReport r set r.status = :status, r.resolvedBy = :resolvedBy,"
                + " r.resolvedAt = :resolvedAt"
                + " where r.team.id = :teamId and r.status = :open and r.targetType = :type"
                + " and r.targetId in (:ids)")
        .setParameter("status", status)
        .setParameter("resolvedBy", resolvedBy)
        .setParameter("resolvedAt", resolvedAt)
        .setParameter("teamId", teamId)
        .setParameter("open", ReportStatus.OPEN)
        .setParameter("type", targetType)
        .setParameter("ids", targetIds)
        .execute();
  }

  /**
   * Closes the open reports of every comment on a publication of a team — the publication a
   * moderator just removed: its comments went with it, and their reports must not stay open on
   * content nobody can open any more (docs/LEDGER_*.md MOD-2).
   */
  public int resolveOpenCommentsOf(
      Long teamId, Long teamEntityId, ReportStatus status, User resolvedBy, Instant resolvedAt) {
    return getEntityManager()
        .createStatement(
            "update ContentReport r set r.status = :status, r.resolvedBy = :resolvedBy,"
                + " r.resolvedAt = :resolvedAt"
                + " where r.team.id = :teamId and r.status = :open"
                + " and ((r.targetType = :type and r.targetId in"
                + " (select c.id from Comment c where c.teamEntity.id = :teamEntityId))"
                + " or (r.targetType = :message and r.targetId in"
                + " (select m.id from Message m where m.conversation.teamEntity.id ="
                + " :teamEntityId)))")
        .setParameter("message", ReportTargetType.MESSAGE)
        .setParameter("status", status)
        .setParameter("resolvedBy", resolvedBy)
        .setParameter("resolvedAt", resolvedAt)
        .setParameter("teamId", teamId)
        .setParameter("open", ReportStatus.OPEN)
        .setParameter("type", ReportTargetType.COMMENT)
        .setParameter("teamEntityId", teamEntityId)
        .execute();
  }

  /** The reports of these teams that quote a conversation (docs/LEDGER_*.md MSG-2). */
  public List<ContentReport> findQuoting(Collection<Long> teamIds) {
    return teamIds.isEmpty() ? List.of() : list("quote is not null and team.id in ?1", teamIds);
  }

  /**
   * Makes the reports of these comments reports of messages, or the other way round, when a team
   * turns messaging on or off: the ids are the same (docs/LEDGER_*.md MSG-2). Decided ones too:
   * they still count for who may hide what.
   */
  public void retarget(Collection<Long> ids, ReportTargetType from, ReportTargetType to) {
    if (ids.isEmpty()) {
      return;
    }
    getEntityManager()
        .createStatement(
            "update ContentReport r set r.targetType = :to"
                + " where r.targetType = :from and r.targetId in (:ids)")
        .setParameter("to", to)
        .setParameter("from", from)
        .setParameter("ids", ids)
        .execute();
  }

  /** The reports a member filed, for the GDPR export. */
  public List<ContentReport> findByReporter(Long domainId, Long reporterId) {
    return list("reporter.id = ?1 and domain.id = ?2 order by createdAt", reporterId, domainId);
  }

  // ------------------------------------------------------------------ account erasure

  /** The reports about a member: their excerpt is the member's own content. */
  public long deleteTargeting(Long userId) {
    return delete("targetUser.id = ?1", userId);
  }

  /** Keeps the member's reports, and the decisions they led to, without the member. */
  public void forgetReporterAndResolver(Long userId) {
    update("reporter = null where reporter.id = ?1", userId);
    update("resolvedBy = null where resolvedBy.id = ?1", userId);
  }
}
