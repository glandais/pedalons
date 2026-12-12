package fr.pedalons.dto.admin;

/**
 * What a catalog refresh did: answered at once with the plan of a dry run (200), or started a pass
 * in the {@code background} (202). With the DTOs so that the resource may read it ({@code
 * ArchitectureTest}).
 */
public record RouteGeneratorCatalogRefreshResult(
    RouteGeneratorCatalogRefreshResponse response, boolean background) {}
