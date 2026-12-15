package fr.pedalons.infrastructure.routedetails;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.ws.rs.ProcessingException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * The one place that decides whether {@code options.named_features} is sent (docs/LEDGER_*.md
 * API-281): the gateway, from its cached capabilities. A real (caching) gateway on the fake client.
 */
class RouteDetailsGatewayNamedFeaturesTest {

  private static final ObjectMapper MAPPER = new ObjectMapper();

  private static final RouteDetailsOptions ASKED = RouteDetailsOptions.namedFeaturesOnly();

  /** Caches its capabilities like production does, the answers coming from the fake. */
  private static RouteDetailsGateway gateway(boolean capabilitiesUnreachable) {
    FakeRouteDetailsClient fake = new FakeRouteDetailsClient();
    RouteDetailsClient client =
        new RouteDetailsClient() {
          @Override
          public RouteDetailsResponse routeDetails(RouteDetailsRequest request) {
            return fake.routeDetails(request);
          }

          @Override
          public RouteDetailsCapabilities capabilities() {
            if (capabilitiesUnreachable) {
              throw new ProcessingException("connection refused");
            }
            return fake.capabilities();
          }
        };
    return new RouteDetailsGateway() {
      @Override
      RouteDetailsClient client(RouteDetailsProfile profile) {
        return client;
      }
    };
  }

  @AfterEach
  void reset() {
    FakeRouteDetailsClient.reset();
  }

  private static RouteDetailsResponse call(RouteDetailsGateway gateway) {
    double[][] line = RouteSlicerTest.meridian(30, 90);
    return gateway.details(line[0], line[1], ASKED);
  }

  private static JsonNode sentOptions() {
    return MAPPER.valueToTree(FakeRouteDetailsClient.lastOptions);
  }

  @Test
  void asked_atApi118WithTheTable_theOptionIsSent_andTheListComesBack() {
    FakeRouteDetailsClient.apiVersion = "1.18";
    RouteDetailsGateway gateway = gateway(false);

    RouteDetailsResponse r = call(gateway);

    assertTrue(sentOptions().get("named_features").asBoolean());
    assertNotNull(r.namedFeatures());
    assertTrue(gateway.namedFeaturesEnabled());
  }

  @Test
  void asked_belowApi118_theOptionIsLeftOut_noMatterWhat() {
    FakeRouteDetailsClient.apiVersion = "1.17";
    RouteDetailsGateway gateway = gateway(false);

    RouteDetailsResponse r = call(gateway);

    assertFalse(sentOptions().has("named_features"), "an unknown key would be a 400");
    assertNull(r.namedFeatures());
    assertFalse(gateway.namedFeaturesEnabled());
  }

  @Test
  void asked_withTheTableNotLoaded_theOptionIsLeftOut() {
    FakeRouteDetailsClient.apiVersion = "1.18";
    FakeRouteDetailsClient.namedFeaturesEnabled = false;
    RouteDetailsGateway gateway = gateway(false);

    RouteDetailsResponse r = call(gateway);

    assertFalse(sentOptions().has("named_features"));
    assertNull(r.namedFeatures());
    assertFalse(gateway.namedFeaturesEnabled());
  }

  @Test
  void asked_whileTheServiceCannotBeReached_theOptionIsLeftOut() {
    FakeRouteDetailsClient.apiVersion = "1.18";
    RouteDetailsGateway gateway = gateway(true);

    assertFalse(gateway.namedFeaturesEnabled());
    // The failed capabilities call paused the fast calls, as in production: end the pause so that
    // the call goes out and its options can be read
    gateway.fastPausedUntil = null;
    call(gateway);

    assertFalse(sentOptions().has("named_features"));
  }

  @Test
  void aSlicedCall_keepsTheOption() {
    FakeRouteDetailsClient.apiVersion = "1.18";
    FakeRouteDetailsClient.limits = new RouteDetailsCapabilities.Limits(200, 5_000);
    RouteDetailsGateway gateway = gateway(false);
    double[][] line = RouteSlicerTest.meridian(401, 50);

    gateway.details(line[0], line[1], ASKED);

    assertTrue(FakeRouteDetailsClient.REQUESTS.size() > 1);
    assertTrue(
        FakeRouteDetailsClient.REQUESTS.stream().allMatch(r -> r.options().wantsNamedFeatures()));
  }

  @Test
  void a400OnARequestWithTheOption_dropsTheCachedCapabilities() {
    FakeRouteDetailsClient.apiVersion = "1.18";
    RouteDetailsGateway gateway = gateway(false);
    call(gateway);
    assertTrue(gateway.namedFeaturesEnabled(), "1.18 cached");

    // The image behind the service is rolled back within the cache hour
    FakeRouteDetailsClient.apiVersion = "1.17";
    assertTrue(gateway.namedFeaturesEnabled(), "still cached: the call below is sent with it");
    RouteDetailsException e = assertThrows(RouteDetailsException.class, () -> call(gateway));
    assertEquals(400, e.status());

    assertFalse(gateway.namedFeaturesEnabled(), "fetched again, and no longer asked");
    call(gateway);
    assertFalse(sentOptions().has("named_features"));
  }
}
