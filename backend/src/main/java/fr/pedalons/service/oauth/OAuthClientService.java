package fr.pedalons.service.oauth;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.oauth.OAuthClientDto;
import fr.pedalons.dto.oauth.OAuthClientListResponse;
import fr.pedalons.dto.oauth.OAuthClientRequest;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthClientRepository;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.text.Normalizer;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import org.jboss.logging.Logger;

/**
 * The applications the current member declares for the OAuth flow (docs/LEDGER_*.md API-201). A
 * member only ever reaches their own: another member's application answers 404.
 */
@ApplicationScoped
public class OAuthClientService {

  private static final Logger LOG = Logger.getLogger(OAuthClientService.class);

  private static final Pattern INVISIBLE = Pattern.compile("[\\p{Cc}\\p{Cf}]");
  private static final Pattern MARKS = Pattern.compile("\\p{M}+");
  private static final Pattern NOT_LETTERS = Pattern.compile("[^\\p{L}]+");

  @Inject OAuthClientRepository oauthClientRepository;
  @Inject OAuthClientDeletion oauthClientDeletion;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject OAuthConsentRepository oauthConsentRepository;
  @Inject UserRepository userRepository;
  @Inject PedalonsQueryContext pedalonsContext;

  @Logged
  public OAuthClientListResponse listMine() {
    List<OAuthClient> clients = oauthClientRepository.findByUser(pedalonsContext.getUserId());
    Map<String, Long> members = authorizedMembers(clients);
    List<OAuthClientDto> items =
        clients.stream()
            .map(c ->
                OAuthClientDto.from(
                    c, members.getOrDefault(AuthSession.OAUTH_CLIENT_PREFIX + c.getClientId(), 0L)))
            .toList();
    return new OAuthClientListResponse(
        items,
        OAuthClient.MAX_PER_USER,
        OAuthClient.MAX_REDIRECT_URIS,
        Issuers.of(pedalonsContext.getDomain()) + "/.well-known/openid-configuration");
  }

  @Logged
  @Transactional
  public OAuthClientDto create(OAuthClientRequest request) {
    Long userId = pedalonsContext.getUserId();
    String name = checkName(request.name());
    List<String> uris = OAuthRedirectUris.normalizeAll(request.redirectUris());
    // Two creations by one account run one after the other: the count below is exact.
    userRepository.lockForOAuthClients(userId);
    if (oauthClientRepository.countByUser(userId) >= OAuthClient.MAX_PER_USER) {
      throw new ConflictException(ErrorCode.OAUTH_CLIENT_LIMIT_REACHED);
    }
    OAuthClient client = new OAuthClient();
    client.setClientId(OAuthClientIds.generate());
    client.setName(name);
    client.setRedirectUris(List.copyOf(uris));
    client.setDomain(pedalonsContext.getDomain());
    client.setUser(userRepository.findById(userId));
    oauthClientRepository.persist(client);
    LOG.infov("OAuth client {0} declared by user {1}", client.getClientId(), userId);
    return OAuthClientDto.from(client, 0);
  }

  @Logged
  @Transactional
  public OAuthClientDto update(Long id, OAuthClientRequest request) {
    OAuthClient client = findOwned(id);
    String name = checkName(request.name());
    List<String> uris = OAuthRedirectUris.normalizeAll(request.redirectUris());
    // A member accepted a name and addresses: any difference makes them accept again
    // (docs/LEDGER_*.md API-270). Live accesses stay.
    boolean changed = !name.equals(client.getName()) || !uris.equals(client.getRedirectUris());
    client.setName(name);
    // A new list: Hibernate's change detection compares the instance. Live accesses stay; a code
    // pending towards a removed address fails at the exchange.
    client.setRedirectUris(List.copyOf(uris));
    client.setUpdatedAt(Instant.now());
    if (changed) {
      // The client row first (exclusive lock, waiting for the writes that cite it), then the
      // consents: the order of every write of the flow, the client before anything else.
      oauthClientRepository.flush();
      long forgotten = oauthConsentRepository.deleteByClient(client.getId());
      LOG.infov(
          "OAuth client {0} changed: {1} consents forgotten", client.getClientId(), forgotten);
    }
    Map<String, Long> members = authorizedMembers(List.of(client));
    return OAuthClientDto.from(
        client, members.getOrDefault(AuthSession.OAUTH_CLIENT_PREFIX + client.getClientId(), 0L));
  }

  @Logged
  @Transactional
  public void delete(Long id) {
    oauthClientDeletion.delete(findOwned(id));
  }

  private OAuthClient findOwned(Long id) {
    return oauthClientRepository
        .findOwned(id, pedalonsContext.getUserId())
        .orElseThrow(NotFoundException::new);
  }

  /** People holding a live access, per {@code oauth:<client_id>}: one query for the page. */
  Map<String, Long> authorizedMembers(List<OAuthClient> clients) {
    return authSessionRepository.countLiveMembersByDeviceClient(
        clients.stream().map(c -> AuthSession.OAUTH_CLIENT_PREFIX + c.getClientId()).toList());
  }

  private static boolean mixesScripts(String word) {
    Character.UnicodeScript first = null;
    for (int i = 0; i < word.length(); ) {
      int cp = word.codePointAt(i);
      i += Character.charCount(cp);
      if (!Character.isLetter(cp)) {
        continue;
      }
      Character.UnicodeScript script = Character.UnicodeScript.of(cp);
      if (first == null) {
        first = script;
      } else if (script != first) {
        return true;
      }
    }
    return false;
  }

  /** Whether a text, once accents, case and everything but letters are ignored, holds the platform's name. */
  static boolean passesForThePlatform(String text) {
    String letters =
        NOT_LETTERS
            .matcher(
                MARKS
                    .matcher(Normalizer.normalize(text, Normalizer.Form.NFD))
                    .replaceAll("")
                    .toLowerCase(Locale.ROOT))
            .replaceAll("");
    return letters.contains("pedalons");
  }

  /**
   * The name kept: trimmed, with no invisible character and nothing that passes for the platform's
   * own name. The filter on publications is the DTO's {@code @AcceptableText}.
   */
  static String checkName(String raw) {
    String name = raw == null ? "" : raw.trim();
    if (name.isEmpty() || name.length() > OAuthClient.MAX_NAME_LENGTH) {
      throw new BadRequestException(ErrorCode.VALIDATION);
    }
    if (INVISIBLE.matcher(name).find() || name.indexOf('{') >= 0 || name.indexOf('}') >= 0) {
      throw new BadRequestException(ErrorCode.OAUTH_CLIENT_NAME_INVALID);
    }
    // Homoglyphs (Cyrillic « е » in « Pеdalons »): no word may mix writing systems.
    for (String word : name.split("\\s+")) {
      if (mixesScripts(word)) {
        throw new BadRequestException(ErrorCode.OAUTH_CLIENT_NAME_INVALID);
      }
    }
    if (passesForThePlatform(name)) {
      throw new BadRequestException(ErrorCode.OAUTH_CLIENT_NAME_INVALID);
    }
    return name;
  }
}
