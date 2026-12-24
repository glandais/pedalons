package fr.pedalons.repository.weather;

import fr.pedalons.domain.weather.WeatherNeed;
import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * What each ride, stage or trip needs from the cache (docs/LEDGER_*.md API-344). Global like the
 * cells — no domain filter; every read starts from ids the caller may already read.
 */
@ApplicationScoped
public class WeatherNeedRepository implements PanacheRepositoryBase<WeatherNeed, Long> {

  /**
   * The owners Météo-France covers: every cell is synced ({@code models_fetched_at = fetched_at})
   * and holds, over the window widened by 30 minutes, Météo-France hours (each with its ECMWF one)
   * that reach both ends within 30 minutes and have no hole. The window starts no earlier than 23 h
   * ago, the purge keeping 24 h. The same rule as {@code WeatherSource#covers}: change both
   * together. Parameters: {@code :now}, plus those of the owner source.
   */
  private static final String COVERED =
      """
      select n.owner_id
      from (select owner_id, cell_ids, to_time,
                   greatest(from_time,
                     least(cast(:now as timestamptz) - interval '23 hours', to_time)) as from_time
              from weather_needs
             where owner_id in ({owners}) and cardinality(cell_ids) > 0) n
      where not exists (
        select 1 from unnest(n.cell_ids) as u(cell_id)
        left join weather_cells c on c.id = u.cell_id
        left join lateral (
          select min(m.time) as first_h, max(m.time) as last_h, count(*) as nb
          from weather_hourly_meteofrance m
          join weather_hourly e on e.cell_id = m.cell_id and e.time = m.time
          where m.cell_id = c.id and m.time >= n.from_time - interval '30 minutes'
            and m.time <= n.to_time + interval '30 minutes') s on true
        where c.id is null or c.fetched_at is null
           or c.models_fetched_at is distinct from c.fetched_at
           or s.first_h is null
           or s.first_h > n.from_time + interval '30 minutes'
           or s.last_h < n.to_time - interval '30 minutes'
           or s.nb <> extract(epoch from (s.last_h - s.first_h)) / 3600 + 1)
      """;

  /** The fragment over the owners of {@code ownerSource}, to embed in a list query. */
  static String coveredSql(String ownerSource) {
    return COVERED.replace("{owners}", ownerSource);
  }

  /** Which of {@code ownerIds} Météo-France covers at {@code now}. */
  public Set<Long> findCovered(Collection<Long> ownerIds, Instant now) {
    if (ownerIds.isEmpty()) {
      return Set.of();
    }
    List<?> rows =
        getEntityManager()
            .createNativeQuery(coveredSql(":ownerIds"), Long.class)
            .setParameter("ownerIds", ownerIds)
            .setParameter("now", Timestamp.from(now))
            .getResultList();
    Set<Long> covered = new HashSet<>();
    for (Object id : rows) {
      covered.add(((Number) id).longValue());
    }
    return covered;
  }

  /** Writes a need unless it is the stored one. Returns how many rows were written. */
  public int upsertIfChanged(
      long ownerId, List<Long> cellIds, Instant from, Instant to, Instant now) {
    String array = cellIds.stream().map(String::valueOf).collect(Collectors.joining(",", "{", "}"));
    return getEntityManager()
        .createNativeStatement(
            """
            insert into weather_needs (owner_id, cell_ids, from_time, to_time, updated_at)
            values (:owner, cast(:cells as bigint[]), :from, :to, :now)
            on conflict (owner_id) do update set
              cell_ids = excluded.cell_ids,
              from_time = excluded.from_time,
              to_time = excluded.to_time,
              updated_at = excluded.updated_at
            where (weather_needs.cell_ids, weather_needs.from_time, weather_needs.to_time)
              is distinct from (excluded.cell_ids, excluded.from_time, excluded.to_time)
            """)
        .setParameter("owner", ownerId)
        .setParameter("cells", array)
        .setParameter("from", Timestamp.from(from))
        .setParameter("to", Timestamp.from(to))
        .setParameter("now", Timestamp.from(now))
        .execute();
  }

  /**
   * Forgets the needs of some owners, one row at a time in ascending order, so two edits never lock
   * the same rows in opposite orders. Joins the caller's transaction.
   */
  @Transactional
  public void deleteByOwners(Collection<Long> ownerIds) {
    ownerIds.stream().distinct().sorted().forEach(id -> delete("ownerId = ?1", id));
  }

  /** The housekeeping: needs whose window ended before {@code cutoff}. */
  public long deleteEndedBefore(Instant cutoff) {
    return delete("toTime < ?1", cutoff);
  }
}
