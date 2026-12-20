package fr.pedalons.service.device;

import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.dto.users.response.PairedDeviceDto;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.service.oauth.OAuthClientNames;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * The devices paired with the current account (docs/LEDGER_*.md API-64): each one is the session
 * its pairing opened. Unpairing revokes that session: the device's next refresh fails, and its
 * access token, which names the session, is refused at once by {@link DeviceSessionFilter}
 * (docs/LEDGER_*.md API-65).
 */
@ApplicationScoped
public class PairedDeviceService {

  @Inject AuthSessionRepository authSessionRepository;

  @Inject OAuthClientNames oauthClientNames;

  @Inject OAuthConsentRepository oauthConsentRepository;

  @Inject PedalonsQueryContext pedalonsContext;

  @Logged
  public List<PairedDeviceDto> listPairedDevices() {
    List<AuthSession> sessions =
        authSessionRepository.findActiveDevicesByUserId(pedalonsContext.getUserId());
    // One query for the page: the registered name of each application (docs/LEDGER_*.md API-201).
    Set<String> clientIds =
        sessions.stream()
            .filter(AuthSession::isOAuthApplication)
            .map(s -> s.getDeviceClient().substring(AuthSession.OAUTH_CLIENT_PREFIX.length()))
            .collect(Collectors.toSet());
    Map<String, String> sessionNames = new java.util.HashMap<>();
    sessions.stream()
        .filter(s -> s.isOAuthApplication() && s.getClientName() != null)
        .forEach(s ->
            sessionNames.put(
                s.getDeviceClient().substring(AuthSession.OAUTH_CLIENT_PREFIX.length()),
                s.getClientName()));
    Map<String, String> names =
        oauthClientNames.names(pedalonsContext.getDomainId(), clientIds, sessionNames);
    return sessions.stream().map(s -> PairedDeviceDto.from(s, applicationName(s, names))).toList();
  }

  /** The name its owner registered; an orphan (deleted, not swept yet) keeps its client_id. */
  private static @Nullable String applicationName(AuthSession session, Map<String, String> names) {
    if (!session.isOAuthApplication()) {
      return null;
    }
    String clientId = session.getDeviceClient().substring(AuthSession.OAUTH_CLIENT_PREFIX.length());
    return names.getOrDefault(clientId, clientId);
  }

  /**
   * A session of someone else, of the site or the app, or already revoked answers the same 404: the
   * caller learns nothing about sessions that are not its own devices.
   */
  @Transactional
  @Logged
  public void unpairDevice(Long sessionId) {
    Long userId = pedalonsContext.getUserId();
    // Read before the revocation: an application's access takes the consent with it, so that a link
    // cannot open the application again without a screen (docs/LEDGER_*.md API-270).
    String deviceClient =
        authSessionRepository
            .findByIdOptional(sessionId)
            .filter(s -> s.getUser().getId().equals(userId))
            .map(AuthSession::getDeviceClient)
            .orElse(null);
    if (authSessionRepository.revokeDevice(sessionId, userId) == 0) {
      throw new NotFoundException();
    }
    if (deviceClient != null && deviceClient.startsWith(AuthSession.OAUTH_CLIENT_PREFIX)) {
      oauthConsentRepository.deleteByUserAndClientId(
          userId, deviceClient.substring(AuthSession.OAUTH_CLIENT_PREFIX.length()));
    }
  }
}
