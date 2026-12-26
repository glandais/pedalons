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
 * What V155 (docs/LEDGER_*.md API-347) leaves in a database Flyway built, which the entity-built
 * schema of the other tests does not prove: the database drops a text with its group, one text per
 * group, and a report's excerpt holds 3000 characters.
 */
@QuarkusTest
class RideStoryMigrationTest extends AbstractBaseTest {

  @Test
  void theTextGoesWithItsGroup_andTheExcerptIsWide() throws SQLException {
    try (PostgreSQLContainer postgres =
        new PostgreSQLContainer(
            DockerImageName.parse(ContainerImages.compose("postgres"))
                .asCompatibleSubstituteFor("postgres"))) {
      postgres.start();
      Flyway.configure()
          .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
          .locations("classpath:db/migration")
          .target("155")
          .load()
          .migrate();
      try (Connection connection =
              DriverManager.getConnection(
                  postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
          Statement statement = connection.createStatement()) {
        // Only the two tables at stake: the foreign keys are not checked while inserting.
        statement.execute("set session_replication_role = replica");
        statement.execute(
            """
            insert into ride_groups
              (id, ride_id, name, start_at, sort_order, created_by_id, created_at, updated_at)
            values (1, 1, 'G', now(), 0, 1, now(), now())
            """);
        String story =
            """
            insert into ride_group_stories
              (id, ride_group_id, text, written_as_leader, last_editor_id, created_by_id,
               created_at, updated_at, version)
            values (%d, 1, 'Belle sortie', false, 1, 1, now(), now(), 0)
            """;
        statement.execute(story.formatted(1));
        statement.execute("set session_replication_role = origin");

        SQLException second =
            org.junit.jupiter.api.Assertions.assertThrows(
                SQLException.class, () -> statement.execute(story.formatted(2)));
        assertEquals("23505", second.getSQLState());

        statement.execute("delete from ride_groups where id = 1");
        assertEquals(0, value(statement, "select count(*) from ride_group_stories"));
        assertEquals(
            3000,
            value(
                statement,
                "select character_maximum_length from information_schema.columns"
                    + " where table_name = 'content_reports' and column_name = 'excerpt'"));
      }
    }
  }

  private static int value(Statement statement, String sql) throws SQLException {
    try (ResultSet rows = statement.executeQuery(sql)) {
      rows.next();
      return rows.getInt(1);
    }
  }
}
