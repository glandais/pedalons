package fr.pedalons.util;

import com.adobe.testing.s3mock.testcontainers.S3MockContainer;
import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.util.Map;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.Network;
import org.testcontainers.containers.wait.strategy.HttpWaitStrategy;

/**
 * Quarkus test resource that starts S3Mock and imgproxy containers for storage and image processing
 * tests. Both containers share a Docker network so imgproxy can access S3Mock by hostname.
 */
public class MinioTestResource implements QuarkusTestResourceLifecycleManager {

  // Not the values of application.properties' %test, which they override: a backend that signed
  // with
  // anything else than its configuration would be refused.
  private static final String IMGPROXY_KEY = "a1".repeat(32);
  private static final String IMGPROXY_SALT = "b2".repeat(32);

  private Network network;
  private S3MockContainer s3mock;
  private GenericContainer<?> imgproxy;

  @Override
  public Map<String, String> start() {
    network = Network.newNetwork();

    s3mock =
        new S3MockContainer(ContainerImages.s3mockVersion())
            .withInitialBuckets("pedalons-test")
            .withNetwork(network)
            .withNetworkAliases("s3mock");
    s3mock.start();

    imgproxy =
        new GenericContainer<>(ContainerImages.compose("imgproxy"))
            .withNetwork(network)
            .withExposedPorts(8080)
            // As in docker-compose.yml: an unsigned URL is refused (docs/LEDGER_*.md AUD-9)
            .withEnv("IMGPROXY_KEY", IMGPROXY_KEY)
            .withEnv("IMGPROXY_SALT", IMGPROXY_SALT)
            .withEnv("IMGPROXY_USE_S3", "true")
            .withEnv("AWS_ACCESS_KEY_ID", "foo")
            .withEnv("AWS_SECRET_ACCESS_KEY", "bar")
            .withEnv("IMGPROXY_S3_ENDPOINT", "http://s3mock:9090")
            .withEnv("AWS_REGION", "us-east-1")
            // As in docker-compose.yml: the default, 1, flattens an animated GIF to its first frame
            .withEnv("IMGPROXY_MAX_ANIMATION_FRAMES", "100")
            .waitingFor(new HttpWaitStrategy().forPath("/health").forPort(8080));
    imgproxy.start();

    String s3Endpoint = s3mock.getHttpEndpoint();
    String imgproxyUrl = "http://" + imgproxy.getHost() + ":" + imgproxy.getMappedPort(8080);

    return Map.of(
        "quarkus.s3.endpoint-override", s3Endpoint,
        "quarkus.s3.aws.credentials.static-provider.access-key-id", "foo",
        "quarkus.s3.aws.credentials.static-provider.secret-access-key", "bar",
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
    if (s3mock != null) {
      s3mock.stop();
    }
    if (network != null) {
      network.close();
    }
  }
}
