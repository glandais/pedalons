package fr.pedalons.domain.weather;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * The cells and the window of one ride, trip stage, or trip without stage, as the planner last saw
 * them: what the list, which cannot sample a track in SQL, needs to tell whether Météo-France covers
 * the whole of it (docs/LEDGER_*.md API-344). Never a stored verdict. Written natively by {@code
 * WeatherNeedRepository}; global like the cells.
 */
@Setter
@Getter
@Entity
@Table(
    name = "weather_needs",
    indexes = {@Index(name = "idx_weather_needs_to", columnList = "to_time")})
@NoArgsConstructor
public class WeatherNeed {

  /** The id of the ride, of the stage, or of the trip without stage. */
  @Id
  @Column(name = "owner_id", nullable = false)
  private Long ownerId;

  /** Ascending. */
  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(name = "cell_ids", nullable = false, columnDefinition = "bigint[]")
  private List<Long> cellIds;

  @Column(name = "from_time", nullable = false)
  private Instant fromTime;

  @Column(name = "to_time", nullable = false)
  private Instant toTime;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;
}
