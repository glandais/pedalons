package fr.pedalons.dto.oauth;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** The UserInfo response of OpenID Connect Core §5.3: a subset of the member's own profile, by scope (docs/LEDGER_*.md API-270): sub with openid, the profile claims with profile, the address with email. */
@Schema(description = "OpenID Connect UserInfo claims of the signed-in user")
@ValidateSchema
@JsonInclude(JsonInclude.Include.NON_NULL)
public record OidcUserInfoResponse(
    @Schema(description = "The person's id: the sub of the id_token", required = true) String sub,
    @Schema(description = "Display name; with the profile scope only") @Nullable String name,
    @Schema(description = "E-mail address; with the email scope only") @Nullable String email,
    @JsonProperty("email_verified")
        @Schema(description = "Whether the e-mail address was verified; with the email scope only")
        @Nullable Boolean emailVerified,
    @Schema(
            description =
                "Absolute URL of the avatar; with the profile scope, absent without an avatar")
        @Nullable String picture,
    @Schema(description = "BCP-47 language tag; with the profile scope, absent when not chosen")
        @Nullable String locale,
    @Schema(description = "IANA time zone; with the profile scope, absent when not chosen")
        @Nullable String zoneinfo) {}
