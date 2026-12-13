package fr.pedalons.dto.users.response;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.PairedDeviceType;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(
    description =
        "A device (Karoo, Garmin) paired with the account by code, or an external application"
            + " the user authorized through OAuth")
@ValidateSchema
public record PairedDeviceDto(
    @Schema(description = "Pairing ID, to unpair the device", required = true) String id,
    @Schema(
            description =
                "Kind of device. OTHER for an external application: applicationName then names it",
            required = true)
        PairedDeviceType type,
    @Nullable
        @Schema(
            description =
                "For an application's access: the name its owner registered — not verified."
                    + " Absent for a device.")
        String applicationName,
    @Schema(description = "When the device was paired", required = true) Instant pairedAt,
    @Nullable @Schema(description = "When the device last renewed its access") Instant lastUsedAt) {

  /**
   * @param applicationName for an application's access, the name its owner registered (docs/LEDGER_*.md
   *     API-201); null for a device
   */
  public static PairedDeviceDto from(AuthSession session, @Nullable String applicationName) {
    return new PairedDeviceDto(
        TsidUtils.toString(session.getId()),
        PairedDeviceType.fromClientId(session.getDeviceClient()),
        applicationName,
        session.getCreatedAt(),
        session.getLastUsedAt());
  }
}
