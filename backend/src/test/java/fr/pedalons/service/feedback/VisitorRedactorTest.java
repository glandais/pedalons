package fr.pedalons.service.feedback;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.dto.feedback.request.ClientContextDto;
import fr.pedalons.dto.feedback.request.ClientLogEntryDto;
import fr.pedalons.enums.ClientLogLevel;
import fr.pedalons.enums.ClientPlatform;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/** What is kept of a report sent without a session (docs/LEDGER_*.md ISSUE-5). */
class VisitorRedactorTest {

  private static final String CHROME_103 =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)"
          + " Chrome/103.0.5060.114 Safari/537.36";

  @Test
  void theContextIsRebuilt_andReducingItTwiceChangesNothing() {
    ClientContextDto reduced =
        VisitorRedactor.context(
            new ClientContextDto(
                ClientPlatform.WEB,
                "made-up",
                "12",
                "macOS 15",
                "Léa's Mac",
                CHROME_103,
                "/equipes/mon-club/sorties/abc",
                "fr",
                "Europe/Paris",
                "mon-club"),
            "abc1234");
    assertEquals(
        new ClientContextDto(
            ClientPlatform.WEB,
            "abc1234",
            null,
            null,
            null,
            "Chrome 103 · macOS",
            "/equipes/…",
            "fr",
            null,
            null),
        reduced);
    assertEquals(reduced, VisitorRedactor.context(reduced, "abc1234"));
  }

  @Test
  void browsers() {
    assertEquals(
        "Safari 17 · iOS",
        VisitorRedactor.browser(
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML,"
                + " like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"));
    assertEquals(
        "Firefox 128 · Windows",
        VisitorRedactor.browser(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0"));
    assertNull(VisitorRedactor.browser("jane@doe.fr"));
    assertNull(VisitorRedactor.browser(null));
  }

  @Test
  void routes() {
    assertEquals("/connexion", VisitorRedactor.route("/connexion?next=/equipes/secret"));
    assertEquals("/", VisitorRedactor.route("/"));
    assertEquals("/…", VisitorRedactor.route("/0612345678"));
    assertEquals("/api/auth/login", VisitorRedactor.apiPath("/api/auth/login"));
    assertEquals(
        "/api/auth/passkeys/…", VisitorRedactor.apiPath("/api/auth/passkeys/0j6fq2zyd3kxb"));
    assertEquals("/api/teams/…", VisitorRedactor.apiPath("/api/teams/mon-club/rides"));
  }

  private static ClientLogEntryDto entry(String source, String message) {
    return new ClientLogEntryDto(Instant.EPOCH, ClientLogLevel.WARN, source, message);
  }

  @Test
  void onlyTheFailedCallsOfTheLogAreKept() {
    List<ClientLogEntryDto> entries = new ArrayList<>();
    entries.add(entry("navigation", "/equipes/mon-club"));
    entries.add(entry("console", "bonjour Léa"));
    entries.add(entry("http", "un texte libre"));
    entries.add(entry("http", "POST /api/auth/login 500 INTERNAL_ERROR"));
    entries.add(entry("http", "GET /api/teams/mon-club ERR_NETWORK"));
    assertEquals(
        List.of("POST /api/auth/login 500 INTERNAL_ERROR", "GET /api/teams/… ERR_NETWORK"),
        VisitorRedactor.logs(entries).stream().map(ClientLogEntryDto::message).toList());

    for (int i = 0; i < 60; i++) {
      entries.add(entry("http", "GET /api/config 500"));
    }
    assertEquals(VisitorRedactor.MAX_LOGS, VisitorRedactor.logs(entries).size());
  }

  @Test
  void freeTextIsMasked() {
    assertEquals(
        "Tél. [redacted], [redacted] ou [redacted]",
        VisitorRedactor.text("Tél. 06 12 34 56 78, +33 6 12 34 56 78 ou 01.23.45.67.89"));
    assertEquals(
        "de [redacted], [redacted] et [redacted]",
        VisitorRedactor.text("de 192.168.1.12, 2001:db8::1 et jane@doe.fr"));
    assertEquals(
        "sur [redacted] hier", VisitorRedactor.text("sur https://pedalons.fr/equipes/x hier"));
  }

  @Test
  void aStackStaysReadable() {
    assertEquals(
        "at Xe (/assets/RideDetailPage-Bx1_aZ9q.js:1:2345)",
        VisitorRedactor.text(
            "at Xe (https://pedalons.fr/assets/RideDetailPage-Bx1_aZ9q.js:1:2345)"));
    String ordinary = "std::vector a::before 12:34:56 v1.2.3";
    assertEquals(ordinary, VisitorRedactor.text(ordinary));
  }
}
