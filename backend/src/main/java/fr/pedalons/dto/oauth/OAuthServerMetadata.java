package fr.pedalons.dto.oauth;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * The discovery document of the domain's authorization server: OpenID Connect Discovery 1.0 and RFC
 * 8414 metadata, with their field names (docs/LEDGER_*.md API-268).
 */
@Schema(description = "OpenID Connect discovery / OAuth 2.0 authorization server metadata")
@ValidateSchema
@JsonInclude(JsonInclude.Include.NON_NULL)
public record OAuthServerMetadata(
    @Schema(description = "The issuer: the site's URL, the iss of every token", required = true)
        String issuer,
    @JsonProperty("authorization_endpoint")
        @Schema(description = "The site's consent page", required = true)
        String authorizationEndpoint,
    @JsonProperty("token_endpoint") @Schema(description = "Token endpoint", required = true)
        String tokenEndpoint,
    @JsonProperty("userinfo_endpoint") @Schema(description = "UserInfo endpoint", required = true)
        String userinfoEndpoint,
    @JsonProperty("jwks_uri") @Schema(description = "The public signing keys", required = true)
        String jwksUri,
    @JsonProperty("revocation_endpoint")
        @Schema(description = "Revocation endpoint (RFC 7009)", required = true)
        String revocationEndpoint,
    @JsonProperty("scopes_supported")
        @Schema(
            description =
                "The seven scopes: openid, profile, email, read, participate, content, team_admin",
            required = true)
        List<String> scopesSupported,
    @JsonProperty("prompt_values_supported")
        @Schema(description = "The prompt values handled: none, login and consent", required = true)
        List<String> promptValuesSupported,
    @JsonProperty("response_types_supported")
        @Schema(description = "Response types", required = true)
        List<String> responseTypesSupported,
    @JsonProperty("response_modes_supported")
        @Schema(description = "Response modes", required = true)
        List<String> responseModesSupported,
    @JsonProperty("grant_types_supported") @Schema(description = "Grant types", required = true)
        List<String> grantTypesSupported,
    @JsonProperty("code_challenge_methods_supported")
        @Schema(description = "PKCE methods", required = true)
        List<String> codeChallengeMethodsSupported,
    @JsonProperty("token_endpoint_auth_methods_supported")
        @Schema(description = "Client authentication at the token endpoint", required = true)
        List<String> tokenEndpointAuthMethodsSupported,
    @JsonProperty("revocation_endpoint_auth_methods_supported")
        @Schema(description = "Client authentication at the revocation endpoint", required = true)
        List<String> revocationEndpointAuthMethodsSupported,
    @JsonProperty("subject_types_supported") @Schema(description = "Subject types", required = true)
        List<String> subjectTypesSupported,
    @JsonProperty("id_token_signing_alg_values_supported")
        @Schema(description = "id_token signing algorithms", required = true)
        List<String> idTokenSigningAlgValuesSupported,
    @JsonProperty("claims_supported") @Schema(description = "Claims", required = true)
        List<String> claimsSupported,
    @JsonProperty("request_parameter_supported")
        @Schema(description = "Always false", required = true)
        boolean requestParameterSupported,
    @JsonProperty("request_uri_parameter_supported")
        @Schema(description = "Always false", required = true)
        boolean requestUriParameterSupported,
    @JsonProperty("claims_parameter_supported")
        @Schema(description = "Always false", required = true)
        boolean claimsParameterSupported,
    @JsonProperty("authorization_response_iss_parameter_supported")
        @Schema(description = "Always true: the response carries iss (RFC 9207)", required = true)
        boolean authorizationResponseIssParameterSupported,
    @JsonProperty("client_id_metadata_document_supported")
        @Schema(
            description =
                "Whether a client_id may be the https URL of its metadata document"
                    + " (draft-ietf-oauth-client-id-metadata-document)",
            required = true)
        boolean clientIdMetadataDocumentSupported) {}
