import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../core/pdl/pdl.dart';
import '../../teams/providers/team_permission_providers.dart';

/// Le mode de la carte des parcours dans son adresse, écrit par le site :
/// `…/parcours/carte?color=heat` (docs/LEDGER_*.md API-216).
PdlMassStyle routesMapStyleFromQuery(Map<String, String> query) =>
    query['color'] == 'heat' ? PdlMassStyle.heat : PdlMassStyle.traces;

/// « Tracés » ou « Chaleur », tel que choisi sur la carte d'une équipe.
///
/// Hors de `RouteFilters`, qui est la clé de la liste, et hors des
/// préférences : comme au site, une nouvelle visite s'ouvre sur les tracés.
/// Un provider parce que le plein écran est une seconde `RoutesMapView`.
///
/// `RoutesPage` l'écoute dans toutes ses vues : le choix survit à un passage
/// par la liste.
final routesMapStyleChoiceProvider = StateProvider.autoDispose
    .family<PdlMassStyle, String>(
      (Ref ref, String teamSlug) => PdlMassStyle.traces,
    );

/// Ce que la carte de l'équipe montre : le choix, pour qui la tuile de chaleur
/// répond ; `null` sinon — ni bascule ni requête, elle serait refusée (403) —
/// et tant que la fiche de l'équipe n'est pas lue.
final routesMapStyleProvider = Provider.autoDispose
    .family<PdlMassStyle?, String>((Ref ref, String teamSlug) {
      // Lu même sans le droit : un lien `?color=heat` attend ainsi la fiche.
      final PdlMassStyle choice = ref.watch(
        routesMapStyleChoiceProvider(teamSlug),
      );
      final bool allowed =
          ref.watch(canSeeRoutesHeatProvider(teamSlug)) ?? false;
      return allowed ? choice : null;
    });
