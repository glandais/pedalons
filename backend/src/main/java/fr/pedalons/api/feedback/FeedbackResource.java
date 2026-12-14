package fr.pedalons.api.feedback;

import fr.pedalons.dto.error.ErrorResponse;
import fr.pedalons.dto.feedback.request.ErrorReportRequest;
import fr.pedalons.dto.feedback.request.FeedbackRequest;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.service.feedback.FeedbackService;
import fr.pedalons.service.security.annotation.RequiresScope;
import jakarta.annotation.security.PermitAll;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.headers.Header;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponses;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

/**
 * Bug reports and suggestions, and the clients' unhandled errors. Open without a session, to the
 * site (docs/LEDGER_*.md ISSUE-5) and the app (ISSUE-11): {@link FeedbackService} limits and
 * redacts those calls.
 */
@Path("/api/feedback")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@PermitAll
@Tag(name = "Feedback", description = "Bug reports, suggestions and automatic error reports")
public class FeedbackResource {

  @Inject FeedbackService feedbackService;

  @POST
  @RequiresScope(OAuthScope.PARTICIPATE)
  @Operation(
      operationId = "sendFeedback",
      summary = "Report a bug or suggest something",
      description =
          "Files a report with the technical context the client attached. It reaches the"
              + " maintainers as an issue of a private repository, naming the member by id only;"
              + " tokens and e-mail addresses are redacted from the context and the log. The site"
              + " and the app may call it without a session: a message or an error is then"
              + " required, and only the platform, the language, the browser's name or the"
              + " system's major version, the app's version if it reads X.Y.Z, the screen's first"
              + " path segment and the failed API calls are kept, at most 128 KB, 3 an hour from"
              + " one address and 20 a day for the whole domain, site and app together. The"
              + " version an app sends without a session is shown, never counted: it never reopens"
              + " an issue.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Received"),
    @APIResponse(
        responseCode = "400",
        description = "Invalid request",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized: an invalid or expired access token",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(responseCode = "413", description = "Body too large"),
    @APIResponse(
        responseCode = "429",
        description = "FEEDBACK_RATE_LIMITED: too many reports lately",
        headers =
            @Header(
                name = "Retry-After",
                description = "Seconds before trying again",
                schema = @Schema(type = SchemaType.INTEGER)),
        content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
  })
  public Response sendFeedback(@Valid FeedbackRequest request) {
    feedbackService.submit(request);
    return Response.noContent().build();
  }

  @POST
  @RequiresScope(OAuthScope.PARTICIPATE)
  @Path("/errors")
  @Operation(
      operationId = "reportClientError",
      summary = "Report an unhandled error",
      description =
          "Sent by a client, without the member's intervention, when it catches an unhandled"
              + " error. The same error reported by many clients becomes one issue. Always 204"
              + " once valid, including past the quota, where it is dropped: a client"
              + " must never retry nor surface this call's failure. The site and the app may call"
              + " it without a session, 10 an hour from one address and 200 a day for the whole"
              + " domain, under the same conditions as sendFeedback.")
  @APIResponses({
    @APIResponse(responseCode = "204", description = "Received, or dropped past the quota"),
    @APIResponse(
        responseCode = "400",
        description = "Invalid request",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(
        responseCode = "401",
        description = "Unauthorized: an invalid or expired access token",
        content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
    @APIResponse(responseCode = "413", description = "Body too large")
  })
  public Response reportClientError(@Valid ErrorReportRequest request) {
    feedbackService.reportError(request);
    return Response.noContent().build();
  }
}
