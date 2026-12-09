package fr.pedalons.service.change;

import java.util.Arrays;
import java.util.Collection;
import java.util.EnumSet;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * A write on a route, a ride, a trip or a GPX preview, as the observers of {@link ContentChanges}
 * see it (docs/LEDGER_*.md API-242). Only the internal id: the observers read the entity again,
 * in the emitter's transaction.
 *
 * @param type the kind of content
 * @param id its internal id
 * @param natures what happened, never empty
 * @param previousSlug the slug the object had before this change, when the change gave it a new
 *     one: a page still open under the old address learns it (docs/LEDGER_*.md API-260)
 */
public record ContentChange(
    ChangeType type, long id, Set<ChangeNature> natures, @Nullable String previousSlug) {

  public ContentChange {
    if (natures.isEmpty()) {
      throw new IllegalArgumentException("A change has at least one nature");
    }
    natures = Set.copyOf(EnumSet.copyOf(natures));
  }

  public ContentChange(ChangeType type, long id, Set<ChangeNature> natures) {
    this(type, id, natures, null);
  }

  /** A route, ride or trip given a new slug: {@code EDITED}, with the old one. */
  public static ContentChange slugChanged(ChangeType type, long id, String previousSlug) {
    return new ContentChange(type, id, EnumSet.of(ChangeNature.EDITED), previousSlug);
  }

  public static ContentChange of(
      ChangeType type, long id, ChangeNature first, ChangeNature... more) {
    EnumSet<ChangeNature> natures = EnumSet.of(first);
    natures.addAll(Arrays.asList(more));
    return new ContentChange(type, id, natures);
  }

  public static ContentChange of(ChangeType type, long id, Collection<ChangeNature> natures) {
    return new ContentChange(type, id, EnumSet.copyOf(natures));
  }

  public boolean has(ChangeNature nature) {
    return natures.contains(nature);
  }

  /** Whether at least one of these natures is among the change's. */
  public boolean hasAny(ChangeNature... wanted) {
    for (ChangeNature nature : wanted) {
      if (natures.contains(nature)) {
        return true;
      }
    }
    return false;
  }
}
