package fr.pedalons.dto.auth.request;

import fr.pedalons.common.EmailAddresses;
import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Builder;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Forgot password request")
@ValidateSchema
@Builder
public record ForgotPasswordRequest(
    @NotBlank
        @Email
        @Size(max = 250)
        @Schema(description = "Email address", examples = "user@example.com")
        String email,
    @Valid
        @Nullable
        @Schema(
            description =
                "Only from the main site's sign-in screen opened by a team site: where to go back"
                    + " once the e-mailed link is followed (docs/LEDGER_*.md API-269). Ignored when"
                    + " it names no usable team site.")
        CentralReturnRequest returnTo) {
  public ForgotPasswordRequest {
    email = EmailAddresses.normalize(email);
  }
}
