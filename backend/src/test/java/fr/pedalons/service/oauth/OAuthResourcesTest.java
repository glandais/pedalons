package fr.pedalons.service.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** The setting of the resources an application may name (docs/LEDGER_*.md API-305). */
class OAuthResourcesTest {

  private static OAuthResources with(String... values) {
    OAuthResources resources = new OAuthResources();
    resources.configured = Optional.of(List.of(values));
    resources.init();
    return resources;
  }

  @Test
  void anEmptySettingIsOff() {
    OAuthResources resources = new OAuthResources();
    resources.configured = Optional.empty();
    resources.init();
    assertFalse(resources.isEnabled());
    assertNull(resources.select(null));
    assertNull(resources.select(List.of()));
    assertThrows(
        OAuthResources.InvalidTargetException.class,
        () -> resources.select(List.of("https://mcp.example/mcp")));
  }

  @Test
  void blanksAreIgnored() {
    assertFalse(with(" ", "").isEnabled());
  }

  @Test
  void selectReadsTheKnownResourceExactly() {
    OAuthResources resources = with("https://mcp.example/mcp", "http://localhost:3000/mcp");
    assertTrue(resources.isEnabled());
    assertEquals("https://mcp.example/mcp", resources.select(List.of("https://mcp.example/mcp")));
    assertEquals(
        "http://localhost:3000/mcp", resources.select(List.of("http://localhost:3000/mcp")));
    for (String other :
        List.of(
            "https://mcp.example/mcp/",
            "HTTPS://mcp.example/mcp",
            "https://mcp.example/MCP",
            "https://mcp.example")) {
      assertThrows(
          OAuthResources.InvalidTargetException.class, () -> resources.select(List.of(other)));
    }
  }

  @Test
  void twoValuesAreRefusedEvenIfKnown() {
    OAuthResources resources = with("https://a.example/mcp", "https://b.example/mcp");
    assertThrows(
        OAuthResources.InvalidTargetException.class,
        () -> resources.select(List.of("https://a.example/mcp", "https://b.example/mcp")));
  }

  @Test
  void anInvalidValueRefusesTheStartup() {
    for (String bad :
        List.of(
            "mcp.example/mcp",
            "/mcp",
            "http://mcp.example/mcp",
            "https://mcp.example/mcp#frag",
            "https://user@mcp.example/mcp",
            "ftp://mcp.example/mcp",
            "https://mcp.example/" + "a".repeat(300))) {
      assertThrows(IllegalStateException.class, () -> with(bad), bad);
    }
  }
}
