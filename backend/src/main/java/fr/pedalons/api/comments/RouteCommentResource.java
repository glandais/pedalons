package fr.pedalons.api.comments;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.dto.comments.request.CommentListParams;
import fr.pedalons.dto.comments.request.CommentRequest;
import fr.pedalons.dto.comments.response.CommentDto;
import fr.pedalons.dto.comments.response.CommentListResponse;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.comment.CommentService;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.*;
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

@Path("/api/teams/{teamSlug}/routes/{entitySlug}/comments")
@Tag(name = "Route Comments", description = "Comment operations for routes")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RolesAllowed("user")
public class RouteCommentResource {

  @Inject CommentService commentService;

  @GET
  @RequiresScope(OAuthScope.READ)
  @Operation(
      operationId = "listRouteComments",
      summary = "List route comments",
      description =
          "Top-level comments with their replies. Passing neither page nor size returns the whole"
              + " tree, as before this endpoint took parameters; passing either paginates the"
              + " top-level comments. parentId switches to listing the replies of a single"
              + " comment.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Comments retrieved",
        content = @Content(schema = @Schema(implementation = CommentListResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "Not a team member",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response listRouteComments(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Route URL slug") @PathParam("entitySlug") String entitySlug,
      @BeanParam CommentListParams params) {
    CommentListResponse response =
        commentService.listComments(teamSlug, entitySlug, EntityType.ROUTE, params.toQuery());
    // Members-only content, and the caller is always identified: never a shared cache entry.
    return Response.ok(response).header(HttpHeaders.CACHE_CONTROL, "private, no-store").build();
  }

  @POST
  @RequiresScope(OAuthScope.PARTICIPATE)
  @Operation(operationId = "createRouteComment", summary = "Create route comment")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Comment created",
        content = @Content(schema = @Schema(implementation = CommentDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid request",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response createRouteComment(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Route URL slug") @PathParam("entitySlug") String entitySlug,
      @Valid CommentRequest request) {
    CommentDto comment =
        commentService.createComment(teamSlug, entitySlug, EntityType.ROUTE, request);
    return Response.status(Response.Status.CREATED).entity(comment).build();
  }

  @DELETE
  @RequiresScope(OAuthScope.PARTICIPATE)
  @Path("/{commentId}")
  @Operation(operationId = "deleteRouteComment", summary = "Delete route comment")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Comment deleted"),
    @APIResponse(
        responseCode = "403",
        description = "Cannot delete",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response deleteRouteComment(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Route URL slug") @PathParam("entitySlug") String entitySlug,
      @Parameter(description = "Comment ID") @PathParam("commentId") String commentId) {
    commentService.deleteComment(
        teamSlug, entitySlug, EntityType.ROUTE, TsidUtils.toLong(commentId));
    return Response.noContent().build();
  }
}
