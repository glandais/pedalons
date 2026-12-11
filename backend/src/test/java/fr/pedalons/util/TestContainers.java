package fr.pedalons.util;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.Network;
import org.testcontainers.containers.wait.strategy.HttpWaitStrategy;
import org.testcontainers.lifecycle.Startables;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;

/**
 * Every container of the tests: PostgreSQL, MinIO, imgproxy and static-map, at the versions of
 * docker-compose.yml. They start together, in the background, while Quarkus builds the application
 * ({@link TestContainersPreStart}); {@link TestContainersResource} waits for them.
 *
 * <p>There is one set per JVM, whatever the class loader asking: the static state lives in the class
 * loaded by the system class loader, which {@link #callShared} reaches. Nothing stops the
 * containers: Ryuk removes them once the JVM is gone, so the run does not wait for it.
 */
public final class TestContainers {

  // Not the values of application.properties' %test, which they override: a backend that signed
  // with anything else than its configuration would be refused.
  private static final String IMGPROXY_KEY = "a1".repeat(32);
  private static final String IMGPROXY_SALT = "b2".repeat(32);

  private static final String MINIO_ROOT_USER = "pedalons";
  private static final String MINIO_ROOT_PASSWORD = "pedalons_secret";

  /**
   * The tiles static-map draws, in Git LFS, rebuilt by {@code scripts/test-tiles.sh}: keep the tracks
   * the tests draw inside its box, around Nantes (longitude -1.61 to -0.86, latitude 47.0 to
   * 47.51); outside it, the service asks tiles.versatiles.org. Sprites and glyphs still come from
   * the network.
   */
  private static final Path TILES = Path.of("src/test/tiles/nantes.versatiles");

  private static final String TILES_IN_CONTAINER = "/tiles/nantes.versatiles";

  private static CompletableFuture<Map<String, String>> started;

  private TestContainers() {}

  /** Starts the containers, without waiting for them. Does nothing when they already are. */
  static void startShared() {
    callShared();
  }

  /** The configuration that leads Quarkus to the containers, once they are ready. */
  static Map<String, String> awaitShared() {
    return callShared().join();
  }

  /** Quarkus loads this class again in its own class loaders: the call goes to the system's. */
  @SuppressWarnings("unchecked")
  private static CompletableFuture<Map<String, String>> callShared() {
    try {
      Class<?> shared =
          ClassLoader.getSystemClassLoader().loadClass(TestContainers.class.getName());
      return (CompletableFuture<Map<String, String>>) shared.getMethod("start").invoke(null);
    } catch (ReflectiveOperationException e) {
      throw new IllegalStateException("Cannot start the test containers", e);
    }
  }

  /** Public for {@link #callShared} only. */
  public static synchronized CompletableFuture<Map<String, String>> start() {
    if (started == null) {
      started = new CompletableFuture<>();
      Thread.ofPlatform().daemon().name("test-containers").start(TestContainers::run);
    }
    return started;
  }

  private static void run() {
    Thread.currentThread().setContextClassLoader(TestContainers.class.getClassLoader());
    try {
      started.complete(startAll());
    } catch (Throwable e) {
      started.completeExceptionally(e);
    }
  }

  @SuppressWarnings("resource") // Ryuk removes them
  private static Map<String, String> startAll() {
    requireTiles();
    Network network = Network.newNetwork();

    // The database is created by each run: durability is irrelevant, and each commit would pay it.
    PostgreSQLContainer postgres =
        new PostgreSQLContainer(
                DockerImageName.parse(ContainerImages.compose("postgres"))
                    .asCompatibleSubstituteFor("postgres"))
            .withCommand(
                "postgres",
                "-c",
                "fsync=off",
                "-c",
                "synchronous_commit=off",
                "-c",
                "full_page_writes=off",
                "-c",
                "checkpoint_timeout=30min")
            .withTmpFs(Map.of("/var/lib/postgresql", "rw"));

    GenericContainer<?> minio =
        new GenericContainer<>(ContainerImages.compose("minio"))
            .withNetwork(network)
            .withNetworkAliases("minio")
            .withExposedPorts(9000)
            .withEnv("MINIO_ROOT_USER", MINIO_ROOT_USER)
            .withEnv("MINIO_ROOT_PASSWORD", MINIO_ROOT_PASSWORD)
            .withCommand("server /data")
            .withTmpFs(Map.of("/data", "rw"))
            .waitingFor(new HttpWaitStrategy().forPath("/minio/health/ready").forPort(9000));

    // imgproxy reaches MinIO by its name in the network
    GenericContainer<?> imgproxy =
        new GenericContainer<>(ContainerImages.compose("imgproxy"))
            .withNetwork(network)
            .withExposedPorts(8080)
            // As in docker-compose.yml: an unsigned URL is refused (docs/LEDGER_*.md AUD-9)
            .withEnv("IMGPROXY_KEY", IMGPROXY_KEY)
            .withEnv("IMGPROXY_SALT", IMGPROXY_SALT)
            .withEnv("IMGPROXY_USE_S3", "true")
            .withEnv("AWS_ACCESS_KEY_ID", MINIO_ROOT_USER)
            .withEnv("AWS_SECRET_ACCESS_KEY", MINIO_ROOT_PASSWORD)
            .withEnv("IMGPROXY_S3_ENDPOINT", "http://minio:9000")
            .withEnv("AWS_REGION", "us-east-1")
            // As in docker-compose.yml: the default, 1, flattens an animated GIF to its first frame
            .withEnv("IMGPROXY_MAX_ANIMATION_FRAMES", "100")
            .waitingFor(new HttpWaitStrategy().forPath("/health").forPort(8080));

    // The renders are real (docs/LEDGER_*.md API-238)
    GenericContainer<?> staticMap =
        new GenericContainer<>(ContainerImages.compose("static-map"))
            .withExposedPorts(8080)
            .withCopyFileToContainer(
                MountableFile.forHostPath(TILES.toAbsolutePath(), 0644), TILES_IN_CONTAINER)
            .withEnv("TILES_FILE", TILES_IN_CONTAINER)
            .waitingFor(new HttpWaitStrategy().forPath("/health").forPort(8080));

    Startables.deepStart(postgres, minio, imgproxy, staticMap).join();

    Map<String, String> config = new HashMap<>();
    config.put("quarkus.datasource.jdbc.url", postgres.getJdbcUrl());
    config.put("quarkus.datasource.username", postgres.getUsername());
    config.put("quarkus.datasource.password", postgres.getPassword());
    config.put("quarkus.s3.endpoint-override", url(minio, 9000));
    config.put("quarkus.s3.aws.credentials.static-provider.access-key-id", MINIO_ROOT_USER);
    config.put("quarkus.s3.aws.credentials.static-provider.secret-access-key", MINIO_ROOT_PASSWORD);
    // Created by the backend at startup (S3StorageService)
    config.put("storage.bucket", "pedalons-test");
    config.put("quarkus.rest-client.imgproxy.url", url(imgproxy, 8080));
    config.put("pedalons.imgproxy.key", IMGPROXY_KEY);
    config.put("pedalons.imgproxy.salt", IMGPROXY_SALT);
    config.put("static-map.url", StaticMapCache.inFrontOf(url(staticMap, 8080)));
    return Map.copyOf(config);
  }

  private static String url(GenericContainer<?> container, int port) {
    return "http://" + container.getHost() + ":" + container.getMappedPort(port);
  }

  /** A checkout without Git LFS holds a pointer of a hundred bytes, on which static-map exits. */
  private static void requireTiles() {
    try {
      if (Files.size(TILES) > 10_000) {
        return;
      }
    } catch (IOException e) {
      throw new IllegalStateException("Cannot read " + TILES.toAbsolutePath(), e);
    }
    throw new IllegalStateException(
        TILES + " is a Git LFS pointer: run git lfs pull --include='backend/src/test/tiles/*'");
  }
}
