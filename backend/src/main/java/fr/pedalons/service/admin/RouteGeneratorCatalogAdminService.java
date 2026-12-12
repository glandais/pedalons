package fr.pedalons.service.admin;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.dto.admin.RouteGeneratorCatalogRefreshRequest;
import fr.pedalons.dto.admin.RouteGeneratorCatalogRefreshResponse;
import fr.pedalons.dto.admin.RouteGeneratorCatalogRefreshResponse.Outcome;
import fr.pedalons.dto.admin.RouteGeneratorCatalogRefreshResponse.RouteGeneratorCatalogRefreshItem;
import fr.pedalons.dto.admin.RouteGeneratorCatalogRefreshResult;
import fr.pedalons.service.route.network.RouteGeneratorCatalogJob;
import fr.pedalons.service.route.network.RouteGeneratorCatalogJob.Options;
import fr.pedalons.service.route.network.RouteGeneratorCatalogJob.Report;
import fr.pedalons.service.security.annotation.Admin;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.List;

/**
 * The manual trigger of the nightly catalog pass (docs/LEDGER_*.md API-207, lot 7): the first
 * measure of its length, a developer, the e2e stack. Platform admin only.
 */
@ApplicationScoped
public class RouteGeneratorCatalogAdminService {

  @Inject RouteGeneratorCatalogJob job;

  @Admin
  public RouteGeneratorCatalogRefreshResult refresh(RouteGeneratorCatalogRefreshRequest request) {
    Long teamId = request.teamId() == null ? null : TsidUtils.toLong(request.teamId());
    Options options = new Options(teamId, request.dryRun());
    if (request.dryRun()) {
      Report report = job.runOnce(Instant.now(), options);
      return new RouteGeneratorCatalogRefreshResult(
          new RouteGeneratorCatalogRefreshResponse(
              report.ran(), report.graphId(), items(report.items())),
          false);
    }
    boolean started = job.startInBackground(options);
    return new RouteGeneratorCatalogRefreshResult(
        new RouteGeneratorCatalogRefreshResponse(started, null, List.of()), true);
  }

  private static List<RouteGeneratorCatalogRefreshItem> items(
      List<RouteGeneratorCatalogJob.Item> items) {
    return items.stream()
        .map(i ->
            new RouteGeneratorCatalogRefreshItem(
                TsidUtils.toString(i.teamId()),
                i.teamSlug(),
                Outcome.valueOf(i.outcome().name()),
                i.types(),
                i.cells()))
        .toList();
  }
}
