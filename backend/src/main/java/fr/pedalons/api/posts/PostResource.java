package fr.pedalons.api.posts;

import fr.pedalons.dto.common.request.SlugChangeRequest;
import fr.pedalons.dto.common.request.StatusChangeRequest;
import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.posts.request.PostRequest;
import fr.pedalons.dto.posts.response.PostDto;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.post.PostService;
import fr.pedalons.service.security.annotation.MemberSessionOnly;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.security.PermitAll;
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

@Path("/api/teams/{teamSlug}/posts")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Posts", description = "Post management and participation operations")
public class PostResource {

  @Inject PostService postService;

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Operation(summary = "Create post", description = "Create a new post with optional groups")
  @APIResponses({
    @APIResponse(
        responseCode = "201",
        description = "Post created successfully",
        content = @Content(schema = @Schema(implementation = PostDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid request",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not a team member",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response createPost(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Valid PostRequest request) {

    PostDto post = postService.createPost(teamSlug, request);

    return Response.status(Response.Status.CREATED).entity(post).build();
  }

  @GET
  @RequiresScope(OAuthScope.READ)
  @Path("/{postSlug}")
  @PermitAll
  @Operation(
      summary = "Get post details",
      description = "Get detailed post information including groups")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Post retrieved successfully",
        content = @Content(schema = @Schema(implementation = PostDto.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or post not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response getPost(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Post URL slug") @PathParam("postSlug") String postSlug) {

    PostDto post = postService.getDto(teamSlug, postSlug);
    // Carries commentCount, which depends on the caller's team membership: not a shared answer.
    return Response.ok(post).header(HttpHeaders.CACHE_CONTROL, "private, no-store").build();
  }

  @PUT
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{postSlug}")
  @Operation(
      summary = "Update post",
      description = "Update post information. Requires organizer permissions.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Post updated successfully",
        content = @Content(schema = @Schema(implementation = PostDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid request",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not authorized to update this post",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or post not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response updatePost(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Post URL slug") @PathParam("postSlug") String postSlug,
      @Valid PostRequest request) {

    PostDto updatedPost = postService.updatePost(teamSlug, postSlug, request);

    return Response.ok(updatedPost).build();
  }

  @DELETE
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{postSlug}")
  @Operation(
      summary = "Delete post",
      description = "Soft delete a post. Requires organizer permissions.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Post deleted successfully"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not authorized to delete this post",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or post not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response deletePost(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Post URL slug") @PathParam("postSlug") String postSlug) {

    postService.deletePost(teamSlug, postSlug);
    return Response.noContent().build();
  }

  @POST
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{postSlug}/undelete")
  @Operation(
      operationId = "undeletePost",
      summary = "Restore post",
      description = "Restore a soft-deleted post. Requires organizer permissions.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Post restored successfully",
        content = @Content(schema = @Schema(implementation = PostDto.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not authorized to restore this post",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or post not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response undeletePost(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Post URL slug") @PathParam("postSlug") String postSlug) {
    PostDto dto = postService.undeletePost(teamSlug, postSlug);
    return Response.ok(dto).build();
  }

  @DELETE
  @MemberSessionOnly
  @Path("/{postSlug}/permanent")
  @Operation(
      operationId = "purgePost",
      summary = "Permanently delete post",
      description =
          "Erase a soft-deleted post and everything that hangs off it (comments, files). Same"
              + " rights as restoring it. Irreversible. The plain delete stays a soft delete.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Permanently deleted"),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description =
            "Not allowed, or removed by moderation and the caller is not a platform admin",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or post not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "ENTITY_NOT_DELETED: the post is not in the trash",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response purgePost(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Post URL slug") @PathParam("postSlug") String postSlug) {
    postService.purgePost(teamSlug, postSlug);
    return Response.noContent().build();
  }

  // ── Status alone, and calendar file (docs/LEDGER_DONE.md WEB-33) ──────────────────────────

  @PATCH
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{postSlug}/status")
  @Operation(
      operationId = "changePostStatus",
      summary = "Change post status",
      description =
          "Change the post's status without sending the full post — what a list row can do. A draft"
              + " published this way for the first time is dated now, unless its date is still to"
              + " come; published again after a return to draft, it keeps its date. A"
              + " scheduled publication time is cleared once the post is no longer a draft. Same"
              + " side effects as a status change through the update. Requires organizer"
              + " permissions.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Status changed",
        content = @Content(schema = @Schema(implementation = PostDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid status",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "403",
        description = "User is not authorized to change this post's status",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "404",
        description = "Team or post not found",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response changeStatus(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Post URL slug") @PathParam("postSlug") String slug,
      @Valid StatusChangeRequest request) {
    PostDto post = postService.updateStatus(teamSlug, slug, request.status());
    return Response.ok(post).build();
  }

  @PATCH
  @RequiresScope(OAuthScope.CONTENT)
  @Path("/{postSlug}/slug")
  @Operation(
      operationId = "changePostSlug",
      summary = "Change post slug",
      description = "Change post URL slug. Requires organizer permissions.")
  @APIResponses({
    @APIResponse(
        responseCode = "200",
        description = "Slug changed successfully",
        content = @Content(schema = @Schema(implementation = PostDto.class))),
    @APIResponse(
        responseCode = "400",
        description = "Invalid slug format",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "409",
        description = "Slug already in use",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  @RolesAllowed("user")
  public Response changeSlug(
      @Parameter(description = "Team URL slug") @PathParam("teamSlug") String teamSlug,
      @Parameter(description = "Current post URL slug") @PathParam("postSlug") String currentSlug,
      @Valid SlugChangeRequest request) {

    PostDto post = postService.updateSlug(teamSlug, currentSlug, request.slug());
    return Response.ok(post).build();
  }
}
