package fr.pedalons.api.changes;

import fr.pedalons.dto.changes.response.ChangeEventDto;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.change.ChangeStreamService;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.sse.Sse;
import jakarta.ws.rs.sse.SseEventSink;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

@Path("/api/me/changes")
@RolesAllowed("user")
@Tag(name = "Changes", description = "Change signals pushed to the signed-in client")
public class ChangeStreamResource {

  @Inject ChangeStreamService changeStreamService;

  @GET
  @RequiresScope(OAuthScope.READ)
  @Produces(MediaType.SERVER_SENT_EVENTS)
  @Operation(
      summary = "Stream change signals",
      description =
          "Server-sent events. `event: change` carries a ChangeEventDto (a signal: read the object"
              + " again, nothing else travels); `event: resync` (data `{}`) says signals may have"
              + " been lost and everything computed must be read again; `event: message` (since"
              + " 23.8.0, member sessions only) carries a MessageEventDto, `{conversationId, rev}`:"
              + " a conversation the person reads changed, or, without rev, they read it on another"
              + " device. A `: ping` comment is sent"
              + " every 25 s. Team signals go to the team's members and platform administrators, a"
              + " GPX preview's to its owner. The stream ends when the access token expires:"
              + " reconnect with a fresh one. Event ids grow per backend and are not resumable.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The event stream",
        content =
            @Content(
                mediaType = MediaType.SERVER_SENT_EVENTS,
                schema = @Schema(implementation = ChangeEventDto.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public void stream(@Context SseEventSink sink, @Context Sse sse) {
    changeStreamService.open(sink, sse);
  }
}
