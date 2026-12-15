package fr.pedalons.dto.routes.request;

import fr.pedalons.common.QueryInstants;
import fr.pedalons.enums.ListViewMode;
import fr.pedalons.enums.RouteSortBy;
import fr.pedalons.enums.SortDirection;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.QueryParam;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import org.jspecify.annotations.Nullable;

/**
 * The route filters plus what only a paginated listing needs: a page, a size and a sort.
 *
 * <p>The tile, the bounding box and the count fold every match into one answer, so they take {@link
 * RouteFilterParams} instead — an {@code ORDER BY} would break their aggregate projection and a page
 * number would mean nothing.
 */
public class RouteListParams extends RouteFilterParams {

  @Parameter(description = "Page number (0-indexed)")
  @QueryParam("page")
  @DefaultValue("0")
  public int page;

  @Parameter(description = "Page size")
  @QueryParam("size")
  @DefaultValue("20")
  public int size;

  @Parameter(
      description =
          "Sort by field (DISTANCE, ELEVATION_GAIN, HILLINESS, DATE_TIME, LAST_USED — the last one"
              + " on a team's list only, for its organisers and administrators and platform admins:"
              + " 400 otherwise)")
  @QueryParam("sortBy")
  public @Nullable RouteSortBy sortBy;

  @Parameter(description = "Sort direction (ASC, DESC)")
  @QueryParam("sortDir")
  public @Nullable SortDirection sortDir;

  @Parameter(
      description =
          "How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty"
              + " and media.assets trimmed to the logo, the first image and the themed"
              + " thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present"
              + " either way. The markdown body, the attachments, the GPX and FIT files and every"
              + " image past the first are dropped. Omitted, or FULL, is"
              + " the previous behaviour, byte for byte.")
  @QueryParam("view")
  public @Nullable ListViewMode view;

  @Parameter(
      description =
          "Leave out the soft-deleted routes, which a team administrator otherwise sees in the"
              + " team's list. Meant for a picker: a deleted route cannot be put on a ride or a"
              + " trip stage. Omitted or false, the previous behaviour.")
  @QueryParam("excludeDeleted")
  @DefaultValue("false")
  public boolean excludeDeleted;

  @Parameter(
      description =
          "Slug of a ride of the route's team left out of lastUsedAt and of the LAST_USED sort:"
              + " the ride sheet asks for the routes it offers without the ride being filled in,"
              + " whose own draft would otherwise give its own date. Every other ride still"
              + " counts, drafts included. An unknown slug, or one of another team, changes"
              + " nothing. Omitted, the previous behaviour.")
  @QueryParam("lastUsedExceptRide")
  public @Nullable String lastUsedExceptRide;

  @Parameter(description = QueryInstants.UPDATED_SINCE_PARAM_DESCRIPTION)
  @QueryParam("updatedSince")
  public @Nullable String updatedSince;

  @Override
  public RouteSearchParams.RouteSearchParamsBuilder toBuilder() {
    return super.toBuilder()
        .page(page)
        .size(size)
        .sortBy(sortBy)
        .sortDir(sortDir)
        .view(view)
        .excludeDeleted(excludeDeleted)
        .lastUsedExceptRide(lastUsedExceptRide)
        .updatedSince(QueryInstants.parse(updatedSince));
  }
}
