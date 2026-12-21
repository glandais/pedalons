package fr.pedalons.repository.limits;

import fr.pedalons.domain.limits.GeocodeDailyCredit;
import io.hypersistence.tsid.TSID;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.List;

@ApplicationScoped
public class GeocodeDailyCreditRepository implements PanacheRepository<GeocodeDailyCredit> {

  /**
   * Spends {@code cost} credits for {@code userId} on {@code day}, unless that would pass {@code
   * cap}. One statement, so concurrent calls — on any backend — never both take the last credits.
   * A first call costing more than the cap is refused too.
   *
   * @return whether the credits were admitted
   */
  public boolean admit(Long userId, LocalDate day, int cost, int cap) {
    if (cost > cap) {
      return false;
    }
    List<Integer> admitted =
        getEntityManager()
            .createNativeQuery(
                """
                insert into geocode_daily_credits (id, user_id, day, credits)
                values (:id, :userId, :day, :cost)
                on conflict (user_id, day) do update
                  set credits = geocode_daily_credits.credits + :cost
                  where geocode_daily_credits.credits + :cost <= :cap
                returning credits
                """,
                Integer.class)
            .setParameter("id", TSID.Factory.getTsid().toLong())
            .setParameter("userId", userId)
            .setParameter("day", day)
            .setParameter("cost", cost)
            .setParameter("cap", cap)
            .getResultList();
    return !admitted.isEmpty();
  }

  /** Deletes the counters of the days before {@code before}; idempotent. */
  public long purgeBefore(LocalDate before) {
    return delete("day < ?1", before);
  }
}
