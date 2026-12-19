import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/widgets/detail_source_button.dart';
import '../../../../keys.dart';
import '../../domain/elevation_refresh.dart';
import '../../domain/shown_route.dart';
import '../../domain/track_key.dart';
import '../../domain/track_surfaces.dart';
import 'route_cursor_controller.dart';
import 'trace_profile.dart';
import 'waypoint_selection.dart';

/// « Profil » et son ⓘ (la source des altitudes), la mention « Profil
/// d'altitude provisoire » tant qu'elle vaut (ledger `MOB-76`), puis le profil
/// de [route] dans le mode [colorBy].
///
/// Le bloc du profil de la section « Parcours » d'un seul parcours
/// (`RouteSection`), et de celle d'un voyage sur une étape choisie : mêmes
/// clés (`keys.routeDetail.profileSource`, `elevationRefining`,
/// `elevationProfile`), une seule par écran.
class RouteProfileBlock extends StatelessWidget {
  const RouteProfileBlock({
    super.key,
    required this.trackKey,
    required this.route,
    required this.colorBy,
    required this.cursor,
    this.selection,
    this.windLeg,
  });

  /// Le parcours que le profil lit (sa mémoire d'altitudes, ses barres).
  final TrackKey trackKey;
  final ShownRoute route;

  /// Le mode, déjà résolu par l'appelant.
  final RouteColorBy colorBy;

  /// Le réticule partagé avec la carte.
  final RouteCursorController cursor;

  /// Le point de parcours choisi, partagé avec la carte et la liste.
  final WaypointSelectionController? selection;

  /// Le leg météo du parcours : l'info-bulle dit le vent dans tous les modes
  /// (`MOB-222`), la bande du vent en Météo ou en Difficulté.
  final WeatherLegDto? windLeg;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Row(
          children: <Widget>[
            Flexible(
              child: Text(
                'rides.routeSection.profile'.tr(),
                style: t.bodyStrong,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            DetailSourceButton(
              key: keys.routeDetail.profileSource,
              semanticLabel: 'rides.routeSection.profileSourceTitle'.tr(),
              onPressed: () => showDetailSourceSheet(
                context,
                key: keys.routeDetail.profileSourceSheet,
                title: 'rides.routeSection.profileSourceTitle'.tr(),
                text: 'routes.elevationCredit'.tr(),
              ),
            ),
          ],
        ),
        // « Profil d'altitude provisoire » tant que c'est l'altitude rapide
        // (`PENDING`) : comme au site, la mention se tait en `FAST` et `HD`.
        if (isElevationPending(route.elevationState))
          Padding(
            key: keys.routeDetail.elevationRefining,
            padding: const EdgeInsets.only(bottom: PdlSpacing.badgeGap),
            child: Text(
              'routes.elevationRefining'.tr(),
              style: t.xs.copyWith(color: c.textDimmed),
            ),
          ),
        RouteProfile(
          trackKey: trackKey,
          route: route,
          mode: colorBy,
          cursor: cursor,
          selection: selection,
          windLeg: windLeg,
          profileKey: keys.routeDetail.elevationProfile,
        ),
      ],
    );
  }
}
