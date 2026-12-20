package fr.pedalons.repository.ad;

import fr.pedalons.domain.ad.AdContact;
import fr.pedalons.repository.common.BaseRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

@ApplicationScoped
public class AdContactRepository implements BaseRepository<AdContact> {

  /**
   * How many messages this sender has relayed since {@code minutes} ago, across every ad and every
   * team.
   *
   * <p>The window is per sender rather than per ad on purpose. Limiting per ad would leave the
   * obvious hole open: a member who may read a team's classifieds may write to all of them, so
   * "three per ad" on twenty ads is sixty relayed emails from one account. What the limit protects
   * is the mail reputation of the domain, and that is consumed by the sender whatever they write
   * to.
   *
   * <p>No domain clause: {@code createdBy} is a user, and a user belongs to exactly one domain, so
   * the sender id already scopes the count. Counting across the sender's own domain boundary is not
   * possible.
   */
  public long countRecentBySender(Long senderId, int minutes) {
    Instant cutoff = Instant.now().minus(minutes, ChronoUnit.MINUTES);
    return count("createdBy.id = ?1 and createdAt > ?2", senderId, cutoff);
  }

  /**
   * When the sender's {@code rank}-th most recent message of the window was relayed, empty when the
   * window holds fewer. With {@code rank} the quota, it is the message whose leaving the window
   * frees a place — the oldest of the window only as long as the window holds no more than the
   * quota, which a lowered quota does not guarantee (docs/LEDGER_*.md WEB-349).
   */
  public Optional<Instant> createdAtOfRecentBySender(Long senderId, int minutes, int rank) {
    Instant cutoff = Instant.now().minus(minutes, ChronoUnit.MINUTES);
    return getEntityManager()
        .createQuery(
            "select c.createdAt from AdContact c where c.createdBy.id = ?1 and c.createdAt > ?2"
                + " order by c.createdAt desc",
            Instant.class)
        .setParameter(1, senderId)
        .setParameter(2, cutoff)
        .setFirstResult(Math.max(rank, 1) - 1)
        .setMaxResults(1)
        .getResultStream()
        .findFirst();
  }
}
