package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** Suspends or resumes messaging for a whole site (docs/LEDGER_*.md MSG-2). */
@Schema(description = "Suspend or resume messaging on a site")
@ValidateSchema
public record DomainMessagingRequest(
    @Schema(description = "Whether every conversation of the site is closed", required = true)
        boolean suspended) {}
