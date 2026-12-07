package fr.pedalons.domain.limits;

import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * The saves of one user on one UTC day that asked for the weather of a GPX preview
 * (docs/LEDGER_*.md API-154). Written by an upsert only ({@code
 * PreviewForecastDailySaveRepository#admit}); mapped so that the test schema has the table and its
 * unique key.
 */
@Getter
@Entity
@Table(
    name = "preview_forecast_daily_saves",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_preview_forecast_daily_saves_user_day",
            columnNames = {"user_id", "day"}),
    indexes = @Index(name = "idx_preview_forecast_daily_saves_day", columnList = "day"))
@NoArgsConstructor
public class PreviewForecastDailySave {

  @Id @Tsid private Long id;

  @Column(name = "user_id", nullable = false)
  private Long userId;

  @Column(name = "day", nullable = false)
  private LocalDate day;

  @Column(name = "saves", nullable = false)
  private int saves;
}
