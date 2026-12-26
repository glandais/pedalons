import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets/refresh_failure.dart';
import '../../ads/providers/ad_list_provider.dart';
import '../../rides/providers/ride_changes.dart';
import '../../rides/providers/ride_stories_provider.dart';
import '../../routes/providers/route_changes.dart';
import 'membership_scoped_content.dart';
import 'team_dashboard_provider.dart';
import 'team_discovery_provider.dart';
import 'team_providers.dart';

/// **Le** point où l'app dit « l'équipe [slug] vient de changer » — créée,
/// réécrite, renommée, supprimée, ou l'une de ses listes d'administration
/// (membres, pages…) modifiée (docs/LEDGER_*.md MOB-165).
///
/// Sont invalidés : la fiche de l'équipe (dont dépendent ses droits,
/// `isTeamOrganizerProvider` / `isTeamAdminProvider`, et sa page), « Mes
/// équipes » (la liste paginée de l'onglet l'écoute), son tableau de bord et
/// la découverte. Invalider un provider que personne n'écoute ne coûte rien.
///
/// [contentScopeChanged] : la visibilité ou le fuseau de l'équipe a changé, ses
/// réglages de taille des groupes et de capitaine, ou l'un de ses modules. Les
/// détails d'entité déjà lus (sorties, voyages, publications, parcours) portent
/// alors une visibilité, des droits ou des heures d'avant : ils sont relus
/// aussi. Et les listes : couper un module retire son contenu des fils
/// — l'accueil, monté en permanence, compris —, du calendrier, de « Ma
/// prochaine sortie », de la semaine, des parcours et des annonces
/// (docs/LEDGER_*.md MOB-257).
///
/// Après un changement de slug, appeler une fois pour l'ancien et une fois
/// pour le nouveau.
///
/// Prend le **conteneur**, pas un `WidgetRef`, comme
/// `notifyRideTemplatesChanged` : l'écriture est une requête, et l'écran qui
/// l'a lancée peut être quitté avant sa réponse. Le conteneur, pris avant le
/// premier `await` (`ProviderScope.containerOf(context, listen: false)`),
/// survit à l'écran.
void notifyTeamChanged(
  ProviderContainer container,
  String slug, {
  bool contentScopeChanged = false,
}) {
  container.invalidate(teamDetailProvider(slug));
  container.invalidate(myTeamsProvider);
  container.invalidate(teamDashboardProvider(slug));
  container.invalidate(teamDiscoveryProvider);
  if (contentScopeChanged) {
    invalidateMembershipScopedContent(container.invalidate);
    invalidateRideChanged(container.invalidate);
    container.invalidate(rideStoriesProvider);
    invalidateRouteChanged(container.invalidate, teamSlug: slug);
    container.invalidate(adListProvider);
  }
}

/// Relit l'équipe [slug] au « tirer pour rafraîchir » de n'importe laquelle de
/// ses sections (docs/LEDGER_*.md MOB-257) : sa fiche, dont dépendent les
/// sections offertes, **et** « Mes équipes », que lisent les boutons « Créer »
/// — ne relire que la fiche laisserait « Créer » après la coupure d'un module.
///
/// Ne lève jamais : une fiche déjà lue reste à l'écran, la section dit elle-même
/// l'échec de sa liste, et le bandeau de la page celui de la fiche
/// (`refreshFailureProvider`, docs/LEDGER_*.md MOB-298).
Future<void> rereadTeam(WidgetRef ref, String slug) {
  ref.invalidate(myTeamsProvider);
  return ref
      .read(refreshFailureProvider(teamDetailProvider(slug)).notifier)
      .reread();
}
