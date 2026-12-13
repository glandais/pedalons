package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Paginated admin list of declared OAuth applications")
@ValidateSchema
public record AdminOAuthClientListResponse(
    @Schema(description = "Newest first", required = true) List<AdminOAuthClientDto> items,
    @Schema(description = "Total number of applications", required = true) long total,
    @Schema(description = "Current page number", required = true) int page,
    @Schema(description = "Page size", required = true) int size) {}
