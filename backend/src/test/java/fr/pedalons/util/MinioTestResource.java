package fr.pedalons.util;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.util.Map;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.Network;
import org.testcontainers.containers.wait.strategy.HttpWaitStrategy;
import org.testcontainers.lifecycle.Startables;

/**
 * Quarkus test resource that starts MinIO (the production image) and imgproxy containers for
 * storage and image processing tests. Both containers share a Docker network so imgproxy can access
 * MinIO by hostname. The bucket is created by the backend at startup (S3StorageService).
 */
public class MinioTestResource implements QuarkusTestResourceLifecycleManager {

  // Not the values of application.properties' %test, which they override: a backend that signed
  // with
  // anything else than its configuration would be refused.
  private static final String IMGPROXY_KEY = "a1".repeat(32);
  private static final String IMGPROXY_SALT = "b2".repeat(32);

  private static final String MINIO_ROOT_USER = "pedalons";
  private static final String MINIO_ROOT_PASSWORD = "pedalons_secret";

  private Network network;
  private GenericContainer<?> minio;
  private GenericContainer<?> imgproxy;

  @Override
  public Map<String, String> start() {
    network = Network.newNetwork();

    minio =
        new GenericContainer<>(ContainerImages.compose("minio"))
            .withNetwork(network)
            .withNetworkAliases("minio")
            .withExposedPorts(9000)
            .withEnv("MINIO_ROOT_USER", MINIO_ROOT_USER)
            .withEnv("MINIO_ROOT_PASSWORD", MINIO_ROOT_PASSWORD)
            .withCommand("server /data")
            .waitingFor(new HttpWaitStrategy().forPath("/minio/health/ready").forPort(9000));

    imgproxy =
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
    Startables.deepStart(minio, imgproxy).join();

    String s3Endpoint = "http://" + minio.getHost() + ":" + minio.getMappedPort(9000);
    String imgproxyUrl = "http://" + imgproxy.getHost() + ":" + imgproxy.getMappedPort(8080);

    return Map.of(
        "quarkus.s3.endpoint-override", s3Endpoint,
        "quarkus.s3.aws.credentials.static-provider.access-key-id", MINIO_ROOT_USER,
        "quarkus.s3.aws.credentials.static-provider.secret-access-key", MINIO_ROOT_PASSWORD,
        "storage.bucket", "pedalons-test",
        "quarkus.rest-client.imgproxy.url", imgproxyUrl,
        "pedalons.imgproxy.key", IMGPROXY_KEY,
        "pedalons.imgproxy.salt", IMGPROXY_SALT);
  }

  @Override
  public void stop() {
    if (imgproxy != null) {
      imgproxy.stop();
    }
    if (minio != null) {
      minio.stop();
    }
    if (network != null) {
      network.close();
    }
  }
}
