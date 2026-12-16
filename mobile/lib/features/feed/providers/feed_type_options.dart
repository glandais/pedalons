import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../teams/providers/team_providers.dart';
import 'publication_feed_provider.dart';

/// Les puces de type du fil d'accueil : Tout, Sorties, Publications, Voyages.
const List<PublicationType?> kFeedTypeOptions = <PublicationType?>[
  null,
  PublicationType.ride,
  PublicationType.post,
  PublicationType.trip,
];

/// Les puces de type que [teams] peuvent remplir (docs/LEDGER_*.md MOB-256) :
/// un type n'est offert que si une équipe au moins a son module — Sorties et
/// Voyages exigent aussi les parcours, dans la **même** équipe, comme
/// `agendaTypeOptions` pour une seule.
///
/// Vide quand aucun type n'est offert : « Tout » seule serait un contrôle sans
/// effet.
List<PublicationType?> feedTypeOptions(List<TeamDetailDto> teams) {
  final List<PublicationType?> types = <PublicationType?>[
    if (teams.any((TeamDetailDto t) => t.enableRides && t.enableRoutes))
      PublicationType.ride,
    if (teams.any((TeamDetailDto t) => t.enablePosts)) PublicationType.post,
    if (teams.any((TeamDetailDto t) => t.enableTrips && t.enableRoutes))
      PublicationType.trip,
  ];
  return types.isEmpty
      ? const <PublicationType?>[]
      : <PublicationType?>[null, ...types];
}

/// Les puces de type du fil d'accueil : celles de mes équipes
/// ([feedTypeOptions]) tant que la portée s'y limite.
///
/// Toutes les quatre sous « Toutes les équipes » — le fil montre alors aussi
/// des équipes publiques dont je ne suis pas membre, et dont les publications
/// existent —, sans équipe, et tant que « Mes équipes » n'est pas là : on ne
/// retire rien sur ce qu'on ne sait pas.
final homeFeedTypeOptionsProvider =
    Provider.autoDispose<List<PublicationType?>>((Ref ref) {
      final PublicationFeedScopeChoice? choice = ref.watch(
        publicationFeedScopeProvider(null),
      );
      final MinRole? scope = choice != null
          ? choice.minRole
          : ref.watch(membershipDefaultScopeProvider);
      final List<TeamDetailDto>? teams = ref.watch(myTeamsProvider).value;
      if (scope == null || teams == null || teams.isEmpty) {
        return kFeedTypeOptions;
      }
      return feedTypeOptions(teams);
    });
