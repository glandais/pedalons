import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';
import 'team_dashboard_provider.dart';

/// Les « Dernières sorties » montrées.
const int kPastRidesShown = 3;

/// Les dernières sorties terminées de [slug], de la plus récente à la plus
/// ancienne (docs/LEDGER_*.md MOB-242) : elles tiennent la place de « Sorties
/// à venir » quand rien n'est à venir, et ne se lisent que dans ce cas — sinon
/// la liste est vide sans appel. Même lecture que le site
/// (`useLatestPastRides`).
///
/// Dix lignes pour trois montrées : la liste garde les sorties supprimées pour
/// qui administre, le tableau de bord n'en montre aucune.
final teamPastRidesProvider = FutureProvider.autoDispose
    .family<List<PublicationDtoRide>, String>((Ref ref, String slug) async {
      final TeamDashboardDto dashboard = await ref.watch(
        teamDashboardProvider(slug).future,
      );
      if (dashboard.upcomingRides?.publications.isNotEmpty ?? true) {
        return const <PublicationDtoRide>[];
      }
      final PublicationListResponse page = await ref
          .read(publicationsClientProvider)
          .listPublications(
            teamSlug: slug,
            type: PublicationType.ride,
            status: Status.published,
            whenField: PublicationWhen.past,
            view: ListViewMode.compact,
            size: 10,
          );
      return page.publications
          .whereType<PublicationDtoRide>()
          .where((PublicationDtoRide r) => !r.deleted)
          .take(kPastRidesShown)
          .toList();
    });
