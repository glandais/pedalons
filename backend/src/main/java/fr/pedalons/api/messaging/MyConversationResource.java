package fr.pedalons.api.messaging;

import fr.pedalons.dto.messaging.response.ConversationListResponse;
import fr.pedalons.service.messaging.ConversationService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

@Path("/api/me/conversations")
@RolesAllowed("user")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Messaging", description = "Conversations and messages; member sessions only")
public class MyConversationResource {

  @Inject ConversationService conversationService;

  @GET
  @MemberSessionOnly
  @Operation(
      operationId = "listMyConversations",
      summary = "The conversations of the caller",
      description =
          "Those with a message, on rides to come or over for less than 15 days, or written in"
              + " since. Read it when the app opens and whenever a message event names a"
              + " conversation that is not in it")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "The conversations of the caller",
        content = @Content(schema = @Schema(implementation = ConversationListResponse.class)))
  })
  public Response listMyConversations() {
    return Response.ok(conversationService.list())
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }
}
