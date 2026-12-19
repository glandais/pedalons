package fr.pedalons.dto.users.request;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.ThemePreference;
import fr.pedalons.enums.UnitSystem;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Builder;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * A partial update of the display preferences: only the fields present are written.
 *
 * <p>Every field is nullable and null means "leave it alone", which is what makes this a PATCH. The
 * timezone alone can be <em>cleared</em> back to "never chosen", by an empty string (the convention
 * of {@code PlaceRequest.notes}); the other fields have no "never chosen" state a screen offers.
 */
@Schema(description = "Partial update of the current user's display preferences")
@ValidateSchema
@Builder
public record UserPreferencesRequest(
    @Nullable
        @Schema(
            description = "Preferred unit system. Omit or send null to leave it unchanged.",
            examples = "METRIC")
        UnitSystem unitSystem,
    @Nullable
        @Schema(
            description = "Preferred colour scheme. Omit or send null to leave it unchanged.",
            examples = "SYSTEM")
        ThemePreference theme,
    @Nullable
        @Schema(
            description =
                "Preferred language as a BCP-47 tag ('fr', 'en', 'fr-CA'). Omit or send null to"
                    + " leave it unchanged. Not validated against the set of translations the app"
                    + " ships: a client asking for a language nobody has translated yet falls back"
                    + " on its own, which is better than a 400 the day a translation lands.",
            examples = "fr")
        @Size(min = 2, max = 10)
        @Pattern(regexp = "^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$", message = "must be a BCP-47 tag")
        String language,
    @Nullable
        @Schema(
            description =
                "Preferred IANA timezone (e.g. 'Europe/Paris'). Omit or send null to leave it"
                    + " unchanged; send an empty string to clear it (back to the device's zone)."
                    + " Validated against the JDK's own timezone database, not a regex.",
            examples = "Europe/Paris")
        @Size(max = 64)
        String timezone,
    @Nullable
        @Schema(
            description =
                "Whether team members may reach you through the classified-ad relay. Omit or send"
                    + " null to leave it unchanged. Setting it to false stops the relay from"
                    + " delivering to you; your ads stay visible, they simply stop being"
                    + " answerable.",
            examples = "true")
        Boolean contactableByMembers) {}
