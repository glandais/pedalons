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
 * The geocoder credits of one user on one UTC day (docs/LEDGER_*.md API-313): the counter of the
 * daily geocoding budget. Written by an upsert only ({@code GeocodeDailyCreditRepository#admit});
 * mapped so that the test schema has the table and its unique key.
 */
@Getter
@Entity
@Table(
    name = "geocode_daily_credits",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_geocode_daily_credits_user_day",
            columnNames = {"user_id", "day"}),
    indexes = @Index(name = "idx_geocode_daily_credits_day", columnList = "day"))
@NoArgsConstructor
public class GeocodeDailyCredit {

  @Id @Tsid private Long id;

  @Column(name = "user_id", nullable = false)
  private Long userId;

  @Column(name = "day", nullable = false)
  private LocalDate day;

  @Column(name = "credits", nullable = false)
  private int credits;
}
