import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/widgets/detail_source_button.dart';
import '../../../../keys.dart';
import '../../providers/trip_detail_provider.dart';
import '../../providers/trip_elevation_provider.dart';
import 'trip_profile.dart';

/// Le profil altimétrique global du voyage, sous la carte de la section
/// « Parcours » (ledger `MOB-134`, lot 9) : « Profil » et son ⓘ (la source des
/// altitudes, comme la sortie), le profil à `PdlMetrics.detailElevation`. Les
/// totaux ne s'y répètent pas : les tuiles du voyage les donnent.
///
/// Coloré par la pente avec son échelle, et en Météo la bande du vent des
/// étapes (ledger `MOB-224`).
///
/// C'est un enrichissement : son échec ne produit pas d'écran d'erreur, et un
/// trou dans le tracé est **signalé** plutôt que masqué.
class TripElevationSection extends ConsumerWidget {
  const TripElevationSection({
    super.key,
    required this.tripKey,
    required this.trip,
  });

  final TripKey tripKey;
  final TripDto trip;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final AsyncValue<TripElevation?> profile = ref.watch(
      tripElevationProvider(tripKey),
    );

    final List<String> gaps = profile.value?.gaps ?? const <String>[];

    // Rien à profiler : le bloc n'existe pas, il ne s'affiche pas vide.
    if (profile.value == null && !profile.isLoading && !profile.hasError) {
      return const SizedBox.shrink();
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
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
              key: keys.trip.profileSource,
              semanticLabel: 'rides.routeSection.profileSourceTitle'.tr(),
              onPressed: () => showDetailSourceSheet(
                context,
                title: 'rides.routeSection.profileSourceTitle'.tr(),
                text: 'routes.elevationCredit'.tr(),
              ),
            ),
          ],
        ),
        TripProfile(tripKey: tripKey, trip: trip),
        if (gaps.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Row(
              children: <Widget>[
                Icon(PdlIcons.warning, size: 15, color: c.textDimmed),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    'trips.profileGaps'.plural(
                      gaps.length,
                      namedArgs: <String, String>{'stages': gaps.join(', ')},
                    ),
                    style: t.xs,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
