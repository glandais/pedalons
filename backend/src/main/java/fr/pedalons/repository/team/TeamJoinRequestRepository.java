package fr.pedalons.repository.team;

import fr.pedalons.domain.team.TeamJoinRequest;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.enums.JoinRequestStatus;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Requests to join a team (docs/LEDGER_*.md API-341). */
@ApplicationScoped
public class TeamJoinRequestRepository implements PanacheRepository<TeamJoinRequest> {

  /**
   * The pending requests an administrator sees: live accounts only, and nobody who is already a
   * member — the previous release, still in service during a rolling deploy, lets someone in without
   * closing their request.
   */
  private static final String LISTED =
      " from TeamJoinRequest r where r.team.id = :teamId and r.status = :status"
          + " and r.user.deleted = false and not exists (select 1 from UserTeam ut"
          + " where ut.team.id = r.team.id and ut.user.id = r.user.id)";

  public Optional<TeamJoinRequest> findPending(Long teamId, Long userId) {
    return find(
            "team.id = ?1 and user.id = ?2 and status = ?3",
            teamId,
            userId,
            JoinRequestStatus.PENDING)
        .firstResultOptional();
  }

  /**
   * A pending request of the team, its row locked until the end of the transaction: an account
   * erasure deleting it waits for the decision, and a decision waiting for an erasure finds it
   * gone. The user is not fetched: its row must not be locked.
   */
  public Optional<TeamJoinRequest> findPendingByIdForUpdate(Long teamId, Long id) {
    return find("team.id = ?1 and id = ?2 and status = ?3", teamId, id, JoinRequestStatus.PENDING)
        .withLock(LockModeType.PESSIMISTIC_WRITE)
        .firstResultOptional();
  }

  /** A pending request of the team, without lock. */
  public Optional<TeamJoinRequest> findPendingById(Long teamId, Long id) {
    return find("team.id = ?1 and id = ?2 and status = ?3", teamId, id, JoinRequestStatus.PENDING)
        .firstResultOptional();
  }

  /**
   * What the person's state in the team is read from: their pending request, else their latest
   * refusal closed after {@code declinedSince}.
   */
  public Optional<TeamJoinRequest> findCurrent(Long teamId, Long userId, Instant declinedSince) {
    return find(
            "team.id = ?1 and user.id = ?2"
                + " and (status = ?3 or (status = ?4 and closedAt > ?5))"
                + " order by createdAt desc, id desc",
            teamId,
            userId,
            JoinRequestStatus.PENDING,
            JoinRequestStatus.DECLINED,
            declinedSince)
        .firstResultOptional();
  }

  public Optional<TeamJoinRequest> findLatestDeclinedSince(
      Long teamId, Long userId, Instant since) {
    return find(
            "team.id = ?1 and user.id = ?2 and status = ?3 and closedAt > ?4"
                + " order by closedAt desc, id desc",
            teamId,
            userId,
            JoinRequestStatus.DECLINED,
            since)
        .firstResultOptional();
  }

  /** Oldest first, the user fetched with the row: one query for the page, one for the total. */
  public PedalonsPage<TeamJoinRequest> findPendingPage(Long teamId, int page, int size) {
    List<TeamJoinRequest> items =
        getEntityManager()
            .createQuery(
                "select r"
                    + LISTED.replace("TeamJoinRequest r", "TeamJoinRequest r join fetch r.user")
                    + " order by r.createdAt, r.id",
                TeamJoinRequest.class)
            .setParameter("teamId", teamId)
            .setParameter("status", JoinRequestStatus.PENDING)
            .setFirstResult(page * size)
            .setMaxResults(size)
            .getResultList();
    long total =
        getEntityManager()
            .createQuery("select count(r)" + LISTED, Long.class)
            .setParameter("teamId", teamId)
            .setParameter("status", JoinRequestStatus.PENDING)
            .getSingleResult();
    return new PedalonsPage<>(items, total);
  }

  /** Requests of a person since {@code since}, whatever became of them, withdrawn ones included. */
  public long countCreatedSince(Long domainId, Long userId, Instant since) {
    return count(
        "team.domain.id = ?1 and user.id = ?2 and createdAt > ?3", domainId, userId, since);
  }

  public long deleteAllOf(Long teamId, Long userId) {
    return delete("team.id = ?1 and user.id = ?2", teamId, userId);
  }

  public List<Long> findPendingIds(Long teamId) {
    return getEntityManager()
        .createQuery(
            "select r.id from TeamJoinRequest r where r.team.id = :teamId and r.status = :status",
            Long.class)
        .setParameter("teamId", teamId)
        .setParameter("status", JoinRequestStatus.PENDING)
        .getResultList();
  }

  public long deletePending(Long teamId) {
    return delete("team.id = ?1 and status = ?2", teamId, JoinRequestStatus.PENDING);
  }

  public long deleteWithdrawnBefore(Instant before) {
    return delete("status = ?1 and closedAt < ?2", JoinRequestStatus.WITHDRAWN, before);
  }

  public long deleteDeclinedBefore(Instant before) {
    return delete("status = ?1 and closedAt < ?2", JoinRequestStatus.DECLINED, before);
  }

  public List<Long> findPendingIdsBefore(Instant before) {
    return getEntityManager()
        .createQuery(
            "select r.id from TeamJoinRequest r where r.status = :status and r.createdAt < :before",
            Long.class)
        .setParameter("status", JoinRequestStatus.PENDING)
        .setParameter("before", before)
        .getResultList();
  }

  /** A bulk delete still conditional on the status: a request decided meanwhile is left alone. */
  public long deletePendingByIds(List<Long> ids) {
    return ids.isEmpty() ? 0 : delete("id in ?1 and status = ?2", ids, JoinRequestStatus.PENDING);
  }

  /** Every request of a person still kept, for the GDPR data export. */
  public List<TeamJoinRequest> findByUser(Long domainId, Long userId) {
    return list(
        "from TeamJoinRequest r join fetch r.team"
            + " where r.team.domain.id = ?1 and r.user.id = ?2 order by r.createdAt, r.id",
        domainId,
        userId);
  }
}
