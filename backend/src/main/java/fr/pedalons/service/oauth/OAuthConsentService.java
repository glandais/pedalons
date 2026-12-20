package fr.pedalons.service.oauth;

import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthConsent;
import fr.pedalons.dto.oauth.AuthorizedApplicationDto;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthClientRepository;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * The applications a member authorized and what they gave them (docs/LEDGER_*.md API-270): the
 * list of « Applications autorisées » and the withdrawal of an access with its consent. A member
 * only ever reaches their own; the owner of an application is never named (docs/LEDGER_*.md
 * API-144).
 */
@ApplicationScoped
public class OAuthConsentService {

  private static final Logger LOG = Logger.getLogger(OAuthConsentService.class);

  @Inject OAuthConsentRepository oauthConsentRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject OAuthClientRepository oauthClientRepository;
  @Inject OAuthClientNames oauthClientNames;
  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;
  @Inject PedalonsQueryContext pedalonsContext;

  /** What accumulates for one application while the lists are folded together. */
  private static final class Entry {
    String clientId;
    @Nullable String name;
    @Nullable OAuthConsent consent;
    final Set<OAuthScope> sessionScopes = EnumSet.noneOf(OAuthScope.class);
    int sessions;
    @Nullable Instant oldestSession;
    @Nullable Instant lastSession;
    @Nullable String sessionName;
    @Nullable Instant sessionNameAt;
  }

  /**
   * The member's applications, most recently used first. Three queries at most, whatever the number
   * of lines: the consents with their application, the live accesses, and the names of the
   * applications that have an access but no consent (skipped when there are none).
   */
  @Logged
  public List<AuthorizedApplicationDto> listMine() {
    Long userId = pedalonsContext.getUserId();
    Map<String, Entry> entries = new LinkedHashMap<>();
    for (OAuthConsent consent : oauthConsentRepository.findByUserWithClient(userId)) {
      Entry e = entry(entries, consent.getClient().getClientId());
      e.consent = consent;
      e.name = consent.getClient().getName();
    }
    for (AuthSession session : authSessionRepository.findActiveDevicesByUserId(userId)) {
      if (!session.isOAuthApplication()) {
        continue;
      }
      Entry e =
          entry(
              entries,
              session.getDeviceClient().substring(AuthSession.OAUTH_CLIENT_PREFIX.length()));
      e.sessions++;
      // The name read in the document, from the most recently created session that holds one.
      if (session.getClientName() != null
          && (e.sessionNameAt == null || session.getCreatedAt().isAfter(e.sessionNameAt))) {
        e.sessionName = session.getClientName();
        e.sessionNameAt = session.getCreatedAt();
      }
      e.sessionScopes.addAll(OAuthScopes.parseStored(session.getScope()));
      Instant created = session.getCreatedAt();
      if (e.oldestSession == null || created.isBefore(e.oldestSession)) {
        e.oldestSession = created;
      }
      Instant used = session.getLastUsedAt() != null ? session.getLastUsedAt() : created;
      if (e.lastSession == null || used.isAfter(e.lastSession)) {
        e.lastSession = used;
      }
    }
    Set<String> unnamed = new HashSet<>();
    entries.values().stream().filter(e -> e.name == null).forEach(e -> unnamed.add(e.clientId));
    Map<String, String> sessionNames = new HashMap<>();
    entries.values().stream()
        .filter(e -> e.sessionName != null)
        .forEach(e -> sessionNames.put(e.clientId, e.sessionName));
    Map<String, String> names =
        oauthClientNames.names(pedalonsContext.getDomainId(), unnamed, sessionNames);

    List<AuthorizedApplicationDto> out = new ArrayList<>();
    for (Entry e : entries.values()) {
      out.add(toDto(e, names));
    }
    out.sort(
        Comparator.comparing((AuthorizedApplicationDto d) ->
                d.lastUsedAt() != null ? d.lastUsedAt() : d.authorizedAt())
            .reversed()
            .thenComparing(AuthorizedApplicationDto::clientId));
    return out;
  }

  private static Entry entry(Map<String, Entry> entries, String clientId) {
    return entries.computeIfAbsent(
        clientId,
        id -> {
          Entry e = new Entry();
          e.clientId = id;
          return e;
        });
  }

  private static AuthorizedApplicationDto toDto(Entry e, Map<String, String> names) {
    // The union: a live session of the legacy path may hold more than the consent shows, and the
    // member must see everything the application can still do (docs/LEDGER_*.md API-270).
    Set<OAuthScope> scopes = EnumSet.copyOf(e.sessionScopes);
    if (e.consent != null) {
      scopes.addAll(OAuthScopes.parseStored(String.join(" ", e.consent.getScopes())));
    }
    Instant authorizedAt =
        e.consent != null
            ? e.consent.getCreatedAt()
            : java.util.Objects.requireNonNull(e.oldestSession);
    Instant lastUsed = e.lastSession;
    if (e.consent != null && (lastUsed == null || e.consent.getLastUsedAt().isAfter(lastUsed))) {
      lastUsed = e.consent.getLastUsedAt();
    }
    return new AuthorizedApplicationDto(
        e.clientId,
        e.name != null ? e.name : names.getOrDefault(e.clientId, e.clientId),
        List.copyOf(java.util.Arrays.stream(OAuthScope.values()).filter(scopes::contains).toList()),
        e.consent != null,
        authorizedAt,
        lastUsed,
        e.sessions,
        OAuthClientNames.kindOf(e.clientId),
        ClientMetadataDocuments.looksLikeDocument(e.clientId)
            ? ClientMetadataDocuments.hostOf(e.clientId)
            : null);
  }

  /**
   * Withdraws what the member gave one application: the consent, every access of theirs, the codes
   * still pending. The client is read with a shared lock first (the order of every write of the
   * flow); one that is gone does not stop the cleanup of what it left. Nothing to withdraw is a 404,
   * and so is an application the member never authorized.
   */
  @Transactional
  @Logged
  public void revokeMine(String clientId) {
    Long userId = pedalonsContext.getUserId();
    oauthClientRepository.findByClientIdForShare(pedalonsContext.getDomainId(), clientId);
    long consents = oauthConsentRepository.deleteByUserAndClientId(userId, clientId);
    int sessions =
        authSessionRepository.revokeUserOAuthClient(
            userId, AuthSession.OAUTH_CLIENT_PREFIX + clientId);
    long codes = authorizationCodeRepository.deleteByUserAndClientId(userId, clientId);
    if (consents + sessions + codes == 0) {
      throw new NotFoundException();
    }
    LOG.infov(
        "OAuth access to {0} withdrawn by user {1}: {2} sessions", clientId, userId, sessions);
  }
}
