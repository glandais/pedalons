package fr.pedalons.service.change;

import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * The payload of the {@code pedalons_changes} Postgres channel (docs/LEDGER_*.md API-243), one
 * JSON object per {@link ContentChange}. Internal to the backends: the clients get {@code
 * ChangeEventDto}. Well under the 8000 bytes a notification may carry (ids, a slug, natures).
 *
 * <p>Unknown properties are ignored when read, so a newer release may add fields while an older
 * one is still listening (rolling deploys run both for about a minute).
 *
 * @param domainId the domain: an event never leaves it
 * @param type the kind of content
 * @param id API identifier: the lowercase TSID, or the public UUID of a preview
 * @param teamId owning team, null for a preview
 * @param teamSlug its slug, null for a preview
 * @param slug the object's slug, null for a preview
 * @param status the object's publication status ({@code DRAFT}, {@code PUBLISHED}…), null for a
 *     preview or when the writer did not say: drafts are shown to organisers only
 * @param ownerUserId a preview's creator, null for a team entity
 * @param natures what happened
 * @param previousSlug the object's slug before this change, when it changed (API-260)
 */
public record ChangeNotification(
    long domainId,
    ChangeType type,
    String id,
    @Nullable Long teamId,
    @Nullable String teamSlug,
    @Nullable String slug,
    @Nullable String status,
    @Nullable Long ownerUserId,
    Set<ChangeNature> natures,
    @Nullable String previousSlug) {

  public ChangeNotification(
      long domainId,
      ChangeType type,
      String id,
      @Nullable Long teamId,
      @Nullable String teamSlug,
      @Nullable String slug,
      @Nullable String status,
      @Nullable Long ownerUserId,
      Set<ChangeNature> natures) {
    this(domainId, type, id, teamId, teamSlug, slug, status, ownerUserId, natures, null);
  }
}
