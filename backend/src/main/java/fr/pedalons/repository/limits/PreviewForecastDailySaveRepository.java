package fr.pedalons.repository.limits;

import fr.pedalons.domain.limits.PreviewForecastDailySave;
import io.hypersistence.tsid.TSID;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.List;

@ApplicationScoped
public class PreviewForecastDailySaveRepository
    implements PanacheRepository<PreviewForecastDailySave> {

  /**
   * Counts one more save for {@code userId} on {@code day}, unless the day already holds {@code
   * cap} of them. One statement, as {@link RouterDailyCallRepository#admit}: concurrent saves — on
   * any backend — never both take the last one.
   *
   * @return whether the save was admitted
   */
  public boolean admit(Long userId, LocalDate day, int cap) {
    List<Integer> admitted =
        getEntityManager()
            .createNativeQuery(
                """
                insert into preview_forecast_daily_saves (id, user_id, day, saves)
                values (:id, :userId, :day, 1)
                on conflict (user_id, day) do update
                  set saves = preview_forecast_daily_saves.saves + 1
                  where preview_forecast_daily_saves.saves < :cap
                returning saves
                """,
                Integer.class)
            .setParameter("id", TSID.Factory.getTsid().toLong())
            .setParameter("userId", userId)
            .setParameter("day", day)
            .setParameter("cap", cap)
            .getResultList();
    return !admitted.isEmpty();
  }

  /** Whether {@code day} already holds {@code cap} saves of {@code userId}. */
  public boolean isSpent(Long userId, LocalDate day, int cap) {
    return count("userId = ?1 and day = ?2 and saves >= ?3", userId, day, cap) > 0;
  }

  /** Deletes the counters of the days before {@code before}; idempotent. */
  public long purgeBefore(LocalDate before) {
    return delete("day < ?1", before);
  }
}
