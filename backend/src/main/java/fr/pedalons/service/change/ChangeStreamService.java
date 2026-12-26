package fr.pedalons.service.change;

import fr.pedalons.enums.TeamRole;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.security.CallerSession;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotAuthorizedException;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.sse.Sse;
import jakarta.ws.rs.sse.SseEventSink;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import org.eclipse.microprofile.jwt.JsonWebToken;

/**
 * Opens a client's change stream (docs/LEDGER_*.md API-243): who the caller is, which teams they
 * belong to, which session their token names and when it expires, then hands the stream to the
 * {@link ChangeHub}.
 */
@ApplicationScoped
public class ChangeStreamService {

  @Inject PedalonsQueryContext pedalonsContext;
  @Inject UserTeamRepository userTeamRepository;
  @Inject ChangeHub hub;
  @Inject CallerSession callerSession;
  @Inject JsonWebToken jwt;

  /**
   * Registers the stream. The caller is the authenticated person of this request, on this domain;
   * the teams are those of the domain they belong to (none is read for a platform administrator,
   * who receives every team's signals).
   */
  @Logged
  public void open(SseEventSink sink, Sse sse) {
    long userId = pedalonsContext.getUserId();
    long domainId = pedalonsContext.getDomainId();
    Long sessionId = callerSession.sessionId();
    if (sessionId == null) {
      // Every access token names its session; without one, nothing could end the stream early.
      throw new NotAuthorizedException("Bearer");
    }
    if (!hub.canAccept(userId)) {
      // Before the sink is touched: a plain error response; the client keeps polling.
      throw new WebApplicationException(
          Response.status(Response.Status.SERVICE_UNAVAILABLE).header("Retry-After", "30").build());
    }
    boolean admin = pedalonsContext.isPlatformAdmin();
    Map<Long, TeamRole> roles = Map.of();
    if (!admin) {
      roles =
          userTeamRepository.findMemberRolesByUsers(Set.of(userId)).getOrDefault(userId, Map.of());
    }
    // exp is in seconds since the epoch; a token without one cannot be authenticated here.
    Instant expiresAt = Instant.ofEpochSecond(jwt.getExpirationTime());
    hub.subscribe(
        userId,
        sessionId,
        domainId,
        admin,
        !pedalonsContext.isDelegated(),
        roles,
        new JaxRsSseChannel(sink, sse),
        expiresAt);
  }
}
