package fr.pedalons.infrastructure.gps;

import java.util.Set;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/** What a member allows at Garmin ({@code GET …/user/permissions}, docs/LEDGER_*.md API-252). */
public sealed interface GarminPermissions {

  /** The permission to create courses, the only one Pédalons uses. */
  String COURSE_IMPORT = "COURSE_IMPORT";

  record Granted(Set<String> permissions) implements GarminPermissions {
    public boolean courseImport() {
      return permissions.contains(COURSE_IMPORT);
    }
  }

  /** 401: the token is refused. */
  record Unauthorized() implements GarminPermissions {}

  /** No usable answer: nothing may be concluded from it. */
  record Unknown() implements GarminPermissions {}

  Pattern NAME = Pattern.compile("\"([A-Z]+(?:_[A-Z]+)+)\"");

  /**
   * Reads the names in {@code {"permissions":["COURSE_IMPORT"]}} without parsing the JSON: the
   * examples of Garmin's successive documents are not all valid, and one had no object around.
   */
  static GarminPermissions parse(@Nullable String body) {
    if (body == null || !body.contains("[")) {
      return new Unknown();
    }
    return new Granted(
        NAME.matcher(body)
            .results()
            .map((MatchResult m) -> m.group(1))
            .collect(Collectors.toSet()));
  }
}
