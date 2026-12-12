package fr.pedalons.dto.oauth;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** The UserInfo response of OpenID Connect Core §5.3: a subset of the member's own profile. */
@Schema(description = "OpenID Connect UserInfo claims of the signed-in user")
@ValidateSchema
@JsonInclude(JsonInclude.Include.NON_NULL)
public record OidcUserInfoResponse(
    @Schema(description = "The person's id: the sub of the id_token", required = true) String sub,
    @Schema(description = "Display name", required = true) String name,
    @Schema(description = "E-mail address", required = true) String email,
    @JsonProperty("email_verified")
        @Schema(description = "Whether the e-mail address was verified", required = true)
        boolean emailVerified,
    @Schema(description = "Absolute URL of the avatar; absent without one")
        @Nullable String picture,
    @Schema(description = "BCP-47 language tag; absent when not chosen") @Nullable String locale,
    @Schema(description = "IANA time zone; absent when not chosen") @Nullable String zoneinfo) {}
