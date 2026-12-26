package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.TeamTier;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Platform admin request to update team governance attributes")
@ValidateSchema
public record AdminTeamAttributesRequest(
    // Optional: a client unaware of the plan never downgrades a team
    // (docs/LEDGER_*.md BILL-10).
    @Nullable
        @Schema(
            description =
                "The team's plan: FREE caps the members and the route planner saves, UNLOCKED"
                    + " lifts both caps. Omitted: left as it is (FREE for a new team).",
            examples = "UNLOCKED")
        TeamTier tier,
    @Nullable
        @Size(max = 500)
        @Schema(
            description =
                "Why the team has its plan, for the platform admin only (« club pilote »,"
                    + " « offert par … »). Omitted: left as it is; blank clears it.",
            maxLength = 500)
        String tierNote,
    @Nullable
        @Schema(
            description =
                "Turns messaging on or off for the team. On, the comments of its rides become"
                    + " discussions; off, the discussions become comments again and the channels of"
                    + " the groups are closed. Omitted: left as it is. Since 23.8.0")
        Boolean messagingEnabled) {}
