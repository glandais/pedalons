package fr.pedalons.repository.beta;

import fr.pedalons.domain.beta.AndroidBetaSignup;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.repository.common.BaseRepository;
import io.hypersistence.tsid.TSID;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** The Android beta sign-ups (docs/LEDGER_*.md API-299). */
@ApplicationScoped
public class AndroidBetaSignupRepository implements BaseRepository<AndroidBetaSignup> {

  public Optional<AndroidBetaSignup> findByUser(Long userId) {
    return find("user.id", userId).firstResultOptional();
  }

  /** Signs the member up; a no-op when they already are, even from two clicks at once. */
  public void insertIfAbsent(Long userId, String language, Instant now) {
    getEntityManager()
        .createNativeStatement(
            """
            insert into android_beta_signups (id, user_id, language, created_at, notice_due_at)
            values (:id, :userId, :language, :now, :now)
            on conflict (user_id) do nothing
            """)
        .setParameter("id", TSID.Factory.getTsid().toLong())
        .setParameter("userId", userId)
        .setParameter("language", language)
        .setParameter("now", now)
        .execute();
  }

  /** Newest first, every domain, the member and their domain fetched with the page. */
  public PedalonsPage<AndroidBetaSignup> findPage(int page, int size) {
    int pageSize = BaseRepository.effectivePageSize(size);
    List<AndroidBetaSignup> items =
        find("from AndroidBetaSignup s join fetch s.user u join fetch u.domain"
                + " order by s.createdAt desc, s.id desc")
            .page(Math.max(0, page), pageSize)
            .list();
    return new PedalonsPage<>(items, count());
  }

  /** The row locked until the transaction ends: an admin and the mail worker both write it. */
  public Optional<AndroidBetaSignup> lock(Long id) {
    return find("id", id).withLock(LockModeType.PESSIMISTIC_WRITE).firstResultOptional();
  }

  public List<Long> findNoticeDueIds(Instant now) {
    return findIds("s.noticeDueAt <= :now order by s.noticeDueAt", now);
  }

  public List<Long> findLinkDueIds(Instant now) {
    return findIds("s.linkDueAt <= :now order by s.linkDueAt", now);
  }

  private List<Long> findIds(String where, Instant now) {
    return getEntityManager()
        .createQuery("select s.id from AndroidBetaSignup s where " + where, Long.class)
        .setParameter("now", now)
        .setMaxResults(50)
        .getResultList();
  }
}
