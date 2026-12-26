package fr.pedalons.api.messaging;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.messaging.request.ConversationNotificationsRequest;
import fr.pedalons.dto.messaging.request.ConversationReadRequest;
import fr.pedalons.dto.messaging.request.ConversationStateRequest;
import fr.pedalons.dto.messaging.request.MessageEditRequest;
import fr.pedalons.dto.messaging.request.MessageRequest;
import fr.pedalons.dto.messaging.response.ConversationDto;
import fr.pedalons.dto.messaging.response.MessageDto;
import fr.pedalons.dto.messaging.response.MessagesResponse;
import fr.pedalons.service.messaging.ConversationService;
import fr.pedalons.service.messaging.MessageService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jspecify.annotations.Nullable;

@Path("/api/conversations/{conversationId}")
@RolesAllowed("user")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Messaging", description = "Conversations and messages; member sessions only")
public class ConversationResource {

  @Inject ConversationService conversationService;
  @Inject MessageService messageService;

  @GET
  @MemberSessionOnly
  @Operation(
      operationId = "getConversation",
      summary = "A conversation",
      description = "With how many people read it")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "A conversation",
        content = @Content(schema = @Schema(implementation = ConversationDto.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such conversation, or not one the caller reads",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getConversation(
      @Parameter(description = "Conversation ID (TSID)") @PathParam("conversationId")
          String conversationId) {
    return Response.ok(conversationService.get(TsidUtils.toLong(conversationId)))
        .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .build();
  }

  @GET
  @Path("/messages")
  @MemberSessionOnly
  @Operation(
      operationId = "listMessages",
      summary = "Messages of a conversation",
      description =
          "Without a parameter, the last page; with beforeSeq, the page before that place; with"
              + " sinceRev, everything that changed since: messages, corrections, deletions."
              + " Applying the same answer twice changes nothing")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Messages of a conversation",
        content = @Content(schema = @Schema(implementation = MessagesResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such conversation, or not one the caller reads",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response listMessages(
      @Parameter(description = "Conversation ID (TSID)") @PathParam("conversationId")
          String conversationId,
      @Parameter(description = "The rev of the last answer: what changed since")
          @QueryParam("sinceRev")
          @Nullable Long sinceRev,
      @Parameter(description = "The messages before this place (seq); ignored with sinceRev")
          @QueryParam("beforeSeq")
          @Nullable Long beforeSeq) {
    Long id = TsidUtils.toLong(conversationId);
    MessagesResponse response =
        sinceRev != null
            ? MessagesResponse.from(messageService.changesSince(id, sinceRev))
            : MessagesResponse.from(messageService.page(id, beforeSeq));
    return Response.ok(response).header(HttpHeaders.CACHE_CONTROL, "private, no-store").build();
  }

  @POST
  @Path("/messages")
  @MemberSessionOnly
  @Operation(
      operationId = "sendMessage",
      summary = "Send a message",
      description = "Idempotent by clientId")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Send a message",
        content = @Content(schema = @Schema(implementation = MessageDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Text empty, too long or refused, or replyToSeq unknown",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "The caller reads it but may not do this",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such conversation, or not one the caller reads",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "429",
        description = "Too many messages in a minute",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response sendMessage(
      @Parameter(description = "Conversation ID (TSID)") @PathParam("conversationId")
          String conversationId,
      @Valid MessageRequest request) {
    return Response.ok(
            MessageDto.from(
                messageService.send(
                    TsidUtils.toLong(conversationId),
                    request.clientId(),
                    request.text(),
                    request.replyToSeq())))
        .build();
  }

  @PUT
  @Path("/messages/{messageId}")
  @MemberSessionOnly
  @Operation(
      operationId = "editMessage",
      summary = "Correct one's own message",
      description = "Within 15 minutes")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Correct one's own message",
        content = @Content(schema = @Schema(implementation = MessageDto.class))),
    @APIResponse(
        responseCode = "403",
        description = "The caller reads it but may not do this",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such conversation, or not one the caller reads",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response editMessage(
      @Parameter(description = "Conversation ID (TSID)") @PathParam("conversationId")
          String conversationId,
      @Parameter(description = "Message ID (TSID)") @PathParam("messageId") String messageId,
      @Valid MessageEditRequest request) {
    return Response.ok(
            MessageDto.from(
                messageService.edit(
                    TsidUtils.toLong(conversationId), TsidUtils.toLong(messageId), request.text())))
        .build();
  }

  @DELETE
  @Path("/messages/{messageId}")
  @MemberSessionOnly
  @Operation(
      operationId = "deleteMessage",
      summary = "Delete a message",
      description = "One's own, or anyone's for an organizer. The text is erased, its place stays")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Done"),
    @APIResponse(
        responseCode = "403",
        description = "The caller reads it but may not do this",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such conversation, or not one the caller reads",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response deleteMessage(
      @Parameter(description = "Conversation ID (TSID)") @PathParam("conversationId")
          String conversationId,
      @Parameter(description = "Message ID (TSID)") @PathParam("messageId") String messageId) {
    messageService.delete(TsidUtils.toLong(conversationId), TsidUtils.toLong(messageId));
    return Response.noContent().build();
  }

  @PUT
  @Path("/read")
  @MemberSessionOnly
  @Operation(
      operationId = "markConversationRead",
      summary = "Mark a conversation as read",
      description = "Up to a place; never goes back")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Done"),
    @APIResponse(
        responseCode = "404",
        description = "No such conversation, or not one the caller reads",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response markConversationRead(
      @Parameter(description = "Conversation ID (TSID)") @PathParam("conversationId")
          String conversationId,
      @Valid ConversationReadRequest request) {
    messageService.markRead(TsidUtils.toLong(conversationId), request.seq());
    return Response.noContent().build();
  }

  @PUT
  @Path("/notifications")
  @MemberSessionOnly
  @Operation(
      operationId = "setConversationNotifications",
      summary = "Choose what is pushed of a conversation",
      description = "For the caller only")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Choose what is pushed of a conversation",
        content = @Content(schema = @Schema(implementation = ConversationDto.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such conversation, or not one the caller reads",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response setConversationNotifications(
      @Parameter(description = "Conversation ID (TSID)") @PathParam("conversationId")
          String conversationId,
      @Valid ConversationNotificationsRequest request) {
    return Response.ok(
            conversationService.setNotifications(TsidUtils.toLong(conversationId), request))
        .build();
  }

  @PUT
  @Path("/state")
  @MemberSessionOnly
  @Operation(
      operationId = "setConversationState",
      summary = "Close or reopen a conversation",
      description = "Organizers of the team only. Closed, it is still read")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Close or reopen a conversation",
        content = @Content(schema = @Schema(implementation = ConversationDto.class))),
    @APIResponse(
        responseCode = "403",
        description = "The caller reads it but may not do this",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "No such conversation, or not one the caller reads",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response setConversationState(
      @Parameter(description = "Conversation ID (TSID)") @PathParam("conversationId")
          String conversationId,
      @Valid ConversationStateRequest request) {
    return Response.ok(
            conversationService.setOpen(TsidUtils.toLong(conversationId), request.open()))
        .build();
  }
}
