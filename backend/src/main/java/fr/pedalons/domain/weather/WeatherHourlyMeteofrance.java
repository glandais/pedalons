package fr.pedalons.domain.weather;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.jspecify.annotations.Nullable;

/**
 * One Météo-France forecast hour of a {@link WeatherCell}, beside the ECMWF one of {@link
 * WeatherHourly} (docs/LEDGER_*.md API-344). No rain probability: the model gives none, it is always
 * read from ECMWF. Same units, writing and purge as {@link WeatherHourly}.
 */
@Setter
@Getter
@Entity
@Table(
    name = "weather_hourly_meteofrance",
    indexes = {@Index(name = "idx_weather_hourly_meteofrance_time", columnList = "time")})
@IdClass(WeatherHourly.Key.class)
@NoArgsConstructor
public class WeatherHourlyMeteofrance {

  @Id
  @Column(name = "cell_id", nullable = false)
  private Long cellId;

  @Id
  @Column(name = "time", nullable = false)
  private Instant time;

  @Column(name = "temperature", nullable = false)
  private double temperature;

  @Column(name = "apparent_temperature", nullable = false)
  private double apparentTemperature;

  @Column(name = "precipitation", nullable = false)
  private double precipitation;

  @Column(name = "weather_code", nullable = false)
  private int weatherCode;

  @Column(name = "wind_speed", nullable = false)
  private double windSpeed;

  @Column(name = "wind_direction", nullable = false)
  private double windDirection;

  @Column(name = "wind_gusts")
  private @Nullable Double windGusts;
}
