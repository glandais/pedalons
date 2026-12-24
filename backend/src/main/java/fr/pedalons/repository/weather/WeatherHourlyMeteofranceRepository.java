package fr.pedalons.repository.weather;

import fr.pedalons.domain.weather.WeatherHourly;
import fr.pedalons.domain.weather.WeatherHourlyMeteofrance;
import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.Statement;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import org.hibernate.query.TypedParameterValue;
import org.hibernate.type.StandardBasicTypes;

/** The Météo-France hours of the weather cells. Global like the cells — no domain filter. */
@ApplicationScoped
public class WeatherHourlyMeteofranceRepository
    implements PanacheRepositoryBase<WeatherHourlyMeteofrance, WeatherHourly.Key> {

  /**
   * Replaces the hours of {@code cellId} from {@code from} on by {@code hours}. A plain upsert would
   * leave hours of an older run in a hole or at the tail of a shorter one. Those before {@code from}
   * stay, for the rides under way.
   */
  public void replace(Long cellId, Instant from, List<WeatherHourlyMeteofrance> hours) {
    getEntityManager()
        .createNativeStatement(
            "delete from weather_hourly_meteofrance where cell_id = :cell and time >= :from")
        .setParameter("cell", cellId)
        .setParameter("from", Timestamp.from(from))
        .execute();
    for (int start = 0; start < hours.size(); start += WeatherHourlyRepository.UPSERT_CHUNK) {
      List<WeatherHourlyMeteofrance> chunk =
          hours.subList(
              start, Math.min(hours.size(), start + WeatherHourlyRepository.UPSERT_CHUNK));
      StringBuilder sql =
          new StringBuilder(
              "insert into weather_hourly_meteofrance (cell_id, time, temperature,"
                  + " apparent_temperature, precipitation, weather_code, wind_speed,"
                  + " wind_direction, wind_gusts) values ");
      for (int i = 0; i < chunk.size(); i++) {
        if (i > 0) {
          sql.append(", ");
        }
        sql.append(
            "(:cell, :t%1$d, :tp%1$d, :at%1$d, :pr%1$d, :wc%1$d, :ws%1$d, :wd%1$d, :wg%1$d)"
                .formatted(i));
      }
      sql.append(
          """
           on conflict (cell_id, time) do update set
            temperature = excluded.temperature,
            apparent_temperature = excluded.apparent_temperature,
            precipitation = excluded.precipitation,
            weather_code = excluded.weather_code,
            wind_speed = excluded.wind_speed,
            wind_direction = excluded.wind_direction,
            wind_gusts = excluded.wind_gusts
          """);
      Statement query = getEntityManager().createNativeStatement(sql.toString());
      query.setParameter("cell", cellId);
      for (int i = 0; i < chunk.size(); i++) {
        WeatherHourlyMeteofrance hour = chunk.get(i);
        query.setParameter("t" + i, Timestamp.from(hour.getTime()));
        query.setParameter("tp" + i, hour.getTemperature());
        query.setParameter("at" + i, hour.getApparentTemperature());
        query.setParameter("pr" + i, hour.getPrecipitation());
        query.setParameter("wc" + i, hour.getWeatherCode());
        query.setParameter("ws" + i, hour.getWindSpeed());
        query.setParameter("wd" + i, hour.getWindDirection());
        query.setParameter(
            "wg" + i, new TypedParameterValue<>(StandardBasicTypes.DOUBLE, hour.getWindGusts()));
      }
      query.execute();
    }
  }

  /** The housekeeping: hours that ended before {@code cutoff}. */
  public long deleteBefore(Instant cutoff) {
    return delete("time < ?1", cutoff);
  }
}
