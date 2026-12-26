package fr.pedalons.schema;

import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.util.ContainerImages;
import io.quarkus.test.junit.QuarkusTest;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * What V157 (docs/LEDGER_*.md API-348) does to a database Flyway built: the roll call is off for
 * the existing teams, the existing registrations are not ticked, and the previous release, which
 * names neither column, still writes.
 */
@QuarkusTest
class RollCallMigrationTest extends AbstractBaseTest {

  private static final String REGISTRATION =
      """
      insert into ride_participations
        (id, ride_group_id, user_id, registered_at, created_by_id, created_at, updated_at, version)
      values (%d, 1, %d, now(), 1, now(), now(), 0)
      """;

  /** A team as the previous release inserts it: {@code enable_roll_call} is not named. */
  private static final String TEAM =
      """
      insert into teams
        (id, domain_id, name, slug, visibility, deleted, enable_ads, enable_trips, created_by_id,
         created_at, updated_at, version)
      values (%d, 1, 'T', 't%d', 'PUBLIC', false, true, true, 1, now(), now(), 0)
      """;

  @Test
  void existingRowsStayUnticked_andThePreviousReleaseStillWrites() throws SQLException {
    try (PostgreSQLContainer postgres =
        new PostgreSQLContainer(
            DockerImageName.parse(ContainerImages.compose("postgres"))
                .asCompatibleSubstituteFor("postgres"))) {
      postgres.start();
      migrate(postgres, "155");
      try (Connection connection =
              DriverManager.getConnection(
                  postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
          Statement statement = connection.createStatement()) {
        // Only the teams and the registrations: the foreign keys are not checked while inserting.
        statement.execute("set session_replication_role = replica");
        statement.execute(REGISTRATION.formatted(1, 1));
        statement.execute(TEAM.formatted(1, 1));

        migrate(postgres, "157");

        statement.execute(REGISTRATION.formatted(2, 2));
        statement.execute(TEAM.formatted(2, 2));
        assertEquals(
            "2", value(statement, "select count(*) from teams where not enable_roll_call"));
        assertEquals(
            "2",
            value(statement, "select count(*) from ride_participations where present_at is null"));
        assertEquals(
            "NO false",
            value(
                statement,
                "select is_nullable || ' ' || column_default from information_schema.columns"
                    + " where table_name = 'teams' and column_name = 'enable_roll_call'"));
        assertEquals(
            "YES timestamp with time zone",
            value(
                statement,
                "select is_nullable || ' ' || data_type from information_schema.columns"
                    + " where table_name = 'ride_participations'"
                    + " and column_name = 'present_at'"));
        assertEquals(
            "1",
            value(
                statement,
                "select count(*) from pg_indexes"
                    + " where indexname = 'idx_ride_participations_present'"
                    + " and indexdef like '%WHERE (present_at IS NOT NULL)'"));
      }
    }
  }

  private static void migrate(PostgreSQLContainer postgres, String target) {
    Flyway.configure()
        .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
        .locations("classpath:db/migration")
        .target(target)
        .load()
        .migrate();
  }

  private static String value(Statement statement, String sql) throws SQLException {
    try (ResultSet rows = statement.executeQuery(sql)) {
      rows.next();
      return rows.getString(1);
    }
  }
}
