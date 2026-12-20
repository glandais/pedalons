package fr.pedalons.repository.route;

import io.quarkus.test.junit.QuarkusTestProfile;
import java.util.Map;

/**
 * The schema of {@link HeatTileBench}: built by Flyway, as in production, so the bench runs on the
 * real indexes — the ordinary tests let Hibernate create the schema and skip the migrations.
 */
public class HeatTileBenchProfile implements QuarkusTestProfile {

  @Override
  public Map<String, String> getConfigOverrides() {
    return Map.of(
        "quarkus.hibernate-orm.schema-management.strategy", "none",
        "quarkus.hibernate-orm.scripts.generation", "none",
        "quarkus.hibernate-orm.statistics", "false",
        "quarkus.flyway.migrate-at-start", "true");
  }
}
