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
import java.util.ArrayList;
import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * {@code V142} gives the rows given up over a GitHub outage another chance and leaves the published
 * ones alone (docs/LEDGER_*.md ISSUE-13). On a PostGIS of its own, like {@link
 * EnumCheckConstraintsTest}: the other tests never run Flyway. A {@code QuarkusTest} too:
 * Flyway's PostgreSQL plugin is only on the classpath Quarkus builds.
 */
@QuarkusTest
class FeedbackGithubRetryMigrationTest extends AbstractBaseTest {

  @Test
  void failedRowsWaitAgain_andTheOthersKeepTheirStatus() throws SQLException {
    try (PostgreSQLContainer postgres =
        new PostgreSQLContainer(
            DockerImageName.parse(ContainerImages.compose("postgres"))
                .asCompatibleSubstituteFor("postgres"))) {
      postgres.start();
      migrate(postgres, "141");
      try (Connection connection =
              DriverManager.getConnection(
                  postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
          Statement statement = connection.createStatement()) {
        // Only the feedback rows matter here, not the site they came from.
        statement.execute(
            "alter table feedback_reports drop constraint fk_feedback_reports_domain");
        insertRows(statement, 1);

        migrate(postgres, "142");

        // The previous release goes on inserting without naming the new columns.
        insertRows(statement, 11);
        List<String> expected =
            List.of(
                "1 PENDING 0 0 null",
                "2 PENDING 0 0 null",
                "3 CREATED 2 0 null",
                "11 FAILED 5 0 null",
                "12 PENDING 3 0 null",
                "13 CREATED 2 0 null");
        assertEquals(expected, rows(statement, "error_signatures"));
        assertEquals(expected, rows(statement, "feedback_reports"));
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

  /** One row given up, one waiting after three outages, one published, in each table. */
  private static void insertRows(Statement statement, int firstId) throws SQLException {
    String[] states = {"'FAILED', 5", "'PENDING', 3", "'CREATED', 2"};
    for (int i = 0; i < states.length; i++) {
      int id = firstId + i;
      statement.execute(
          """
          insert into error_signatures
            (id, fingerprint, platform, title, first_seen_at, last_seen_at, occurrence_count,
             versions, issue_closed, versions_at_close, github_status, github_attempts)
          values (%d, 'f%d', 'WEB', 'Boom', now(), now(), 1, '[]', false, '[]', %s)
          """
              .formatted(id, id, states[i]));
      statement.execute(
          """
          insert into feedback_reports
            (id, domain_id, kind, platform, message, context, created_at,
             github_status, github_attempts)
          values (%d, 1, 'BUG', 'WEB', 'Boom', '{}', now(), %s)
          """
              .formatted(id, states[i]));
    }
  }

  private static List<String> rows(Statement statement, String table) throws SQLException {
    List<String> rows = new ArrayList<>();
    try (ResultSet result =
        statement.executeQuery(
            "select id, github_status, github_attempts, github_failures, github_retry_at from "
                + table
                + " order by id")) {
      while (result.next()) {
        rows.add(
            "%d %s %d %d %s"
                .formatted(
                    result.getLong(1),
                    result.getString(2),
                    result.getInt(3),
                    result.getInt(4),
                    result.getString(5)));
      }
    }
    return rows;
  }
}
