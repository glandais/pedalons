package fr.pedalons.dto.admin;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.beta.AndroidBetaSignup;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** An Android beta sign-up as the platform admin follows it (docs/LEDGER_*.md API-299). */
@Schema(description = "Admin view of an Android beta sign-up, with its member")
@ValidateSchema
public record AdminAndroidBetaSignupDto(
    @Schema(description = "Sign-up ID (TSID)", required = true) String id,
    @Schema(description = "Member ID (TSID)", required = true) String userId,
    @Schema(required = true) String displayName,
    @Schema(required = true) String email,
    @Schema(description = "Domain hostname", required = true) String domainName,
    @Schema(required = true) Instant createdAt,
    @Schema(description = "When an admin ticked the member as added to the testers' Google group")
        @Nullable Instant groupAddedAt,
    @Schema(description = "When the store link is to be mailed; absent when none is owed")
        @Nullable Instant linkDueAt,
    @Schema(description = "The last time the store link was mailed") @Nullable Instant linkSentAt) {

  public static AdminAndroidBetaSignupDto from(AndroidBetaSignup s) {
    User user = s.getUser();
    return new AdminAndroidBetaSignupDto(
        TsidUtils.toString(s.getId()),
        TsidUtils.toString(user.getId()),
        user.getDisplayName(),
        user.getEmail(),
        user.getDomain().getDomain(),
        s.getCreatedAt(),
        s.getGroupAddedAt(),
        s.getLinkDueAt(),
        s.getLinkSentAt());
  }
}
