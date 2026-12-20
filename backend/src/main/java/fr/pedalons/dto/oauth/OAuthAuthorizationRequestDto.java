package fr.pedalons.dto.oauth;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.OAuthAuthorizeDecision;
import fr.pedalons.enums.OAuthClientKind;
import fr.pedalons.enums.OAuthRedirectKind;
import fr.pedalons.enums.OAuthScope;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * What the consent screens show, read from a validated authorization request (docs/LEDGER_*.md
 * API-201). Never the owner of the application (docs/LEDGER_*.md API-144).
 */
@Schema(description = "What the consent screen shows, read from a validated authorization request")
@ValidateSchema
public record OAuthAuthorizationRequestDto(
    @Schema(description = "The application's public client_id", required = true) String clientId,
    @Schema(
            description = "The name its owner registered — not verified by the platform",
            required = true)
        String applicationName,
    @Schema(
            description = "The redirect_uri as sent, found among the registered ones",
            required = true)
        String redirectUri,
    @Schema(description = "The kind of the registered address it matched", required = true)
        OAuthRedirectKind redirectKind,
    @Schema(
            description =
                "The scopes the application asks for, closed under the ladder read < participate <"
                    + " content < team_admin (asking for content gives read, participate and"
                    + " content), in the canonical order (docs/LEDGER_*.md API-270)",
            required = true)
        List<OAuthScope> scopes,
    @Schema(
            description =
                "Where « Refuser » sends the browser: redirect_uri with error=access_denied, state"
                    + " and iss (RFC 9207)",
            required = true)
        String denyRedirectUri,
    @Schema(
            description =
                "The scopes the member never accepted from this application: all of them without a"
                    + " remembered consent, else those the consent lacks. The screen marks them"
                    + " « new » when they are not all of scopes.",
            required = true)
        List<OAuthScope> newScopes,
    @Schema(
            description =
                "What to do: ASK shows the consent screen; ISSUE approves without a screen"
                    + " (POST /api/oauth/authorize with remembered=true); RETURN_ERROR sends the"
                    + " browser to errorRedirectUri without a click; OFFER_RETURN offers a card and"
                    + " a click to it, never an automatic redirect.",
            required = true)
        OAuthAuthorizeDecision decision,
    @Nullable
        @Schema(
            description =
                "redirect_uri with the error of prompt=none (login_required or consent_required),"
                    + " state and iss. Present with RETURN_ERROR and OFFER_RETURN, and as the"
                    + " fallback of ISSUE under prompt=none.")
        String errorRedirectUri,
    @Schema(
            description =
                "REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local"
                    + " MCP package; METADATA_DOCUMENT: described by the document its client_id"
                    + " points to, not vetted",
            required = true)
        OAuthClientKind clientKind,
    @Schema(
            description =
                "Whether approving remembers the consent, so that the screen does not come back:"
                    + " only a declared application towards a plain https address",
            required = true)
        boolean remembersConsent,
    @Nullable
        @Schema(
            description =
                "METADATA_DOCUMENT only: the host serving the document, the only guarantee of the"
                    + " name")
        String clientHost,
    @Nullable
        @Schema(
            description =
                "The host the code goes to, for an http or https address; null for a private"
                    + " scheme")
        String redirectHost) {}
