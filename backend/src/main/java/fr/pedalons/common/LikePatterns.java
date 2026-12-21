package fr.pedalons.common;

/**
 * {@code LIKE} patterns built from what a user typed.
 *
 * <p>The term is matched literally: {@code %} and {@code _} typed in a search box are characters to
 * find, not wildcards — unescaped, {@code %} matched every row and {@code _} any character
 * (docs/LEDGER_*.md SEC-22, audit L12). They are escaped with {@code !}, which the
 * condition built by {@link #matches} declares: relying on PostgreSQL's default backslash does
 * not work, the SQL Hibernate generates does not leave it in force.
 *
 * <p>Case and accents are ignored on both sides: « Etienne » finds « Étienne » and the reverse
 * (docs/LEDGER_*.md API-313). The folding is PostgreSQL's alone, through {@code search_text} (see
 * {@code PedalonsFunctionContributor}), so that the pattern and the column cannot drift apart.
 */
public final class LikePatterns {

  private static final String ESCAPE = "escape '!'";

  private LikePatterns() {}

  /**
   * The HQL condition « {@code field} matches {@code param} », ignoring case and accents.
   *
   * @param param the parameter as the query writes it ({@code :search}, {@code ?2}), bound to a
   *     pattern from {@link #contains}
   */
  public static String matches(String field, String param) {
    return "search_text(" + field + ") like search_text(" + param + ") " + ESCAPE;
  }

  /** A pattern matching any value that contains {@code term}, as typed. */
  public static String contains(String term) {
    return "%" + escape(term) + "%";
  }

  /**
   * The full-width forms are escaped too: {@code unaccent} turns them into the ASCII ones after
   * this escaping, and they would come out as wildcards.
   */
  static String escape(String term) {
    return term.replaceAll("[!%_！％＿]", "!$0");
  }
}
