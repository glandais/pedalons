package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.TeamTier;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Platform admin request to update team governance attributes")
@ValidateSchema
public record AdminTeamAttributesRequest(
    @Nullable
        @Schema(
            description =
                "Ignored since 16.11.0 (always true); kept so that older clients still send a valid"
                    + " request.",
            deprecated = true)
        Boolean visibilityEditable,
    @Nullable
        @Schema(
            description =
                "Deprecated: team admins now set it through TeamRequest.joinable. Still applied"
                    + " when present, so an older client keeps working; omitted: left as it is.",
            deprecated = true,
            examples = "false")
        Boolean joinable,
    @Nullable
        @Schema(
            description =
                "Ignored since 16.11.0 (always true); kept so that older clients still send a valid"
                    + " request.",
            deprecated = true)
        Boolean addMemberAllowed,
    @Nullable
        @Schema(
            description =
                "Ignored since 16.11.0 (always true); kept so that older clients still send a valid"
                    + " request.",
            deprecated = true)
        Boolean enableRoutePlanner,
    @Nullable
        @Schema(
            description =
                "Ignored since 16.11.0 (always true); kept so that older clients still send a valid"
                    + " request.",
            deprecated = true)
        Boolean publicContentAllowed,
    // Optional for the same reason: a client unaware of the plan never downgrades a team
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
        String tierNote) {}
