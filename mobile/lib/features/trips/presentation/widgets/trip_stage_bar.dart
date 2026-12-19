import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/reveal_when_selected.dart';
import '../../../../keys.dart';
import '../../../rides/presentation/widgets/map_track_palette.dart';
import '../../providers/trip_detail_provider.dart';

/// La barre des étapes de la page d'un voyage (ledger `MOB-261`, comme
/// `WEB-329` au site), l'ossature de `RideGroupBar` : « Tous », puis une
/// pastille par étape **dans l'ordre du voyage** — on rejoint le voyage, pas
/// une étape, aucune n'est mise en tête.
///
/// La pastille dit la forme courte « 2 · sam. 14 » ([chipLabel]), le jour lu
/// dans le fuseau de l'étape ; le lecteur d'écran lit le nom et la date
/// entière. Elle s'ouvre sur la couleur du tracé de l'étape sur la carte de
/// « Tous » (`TripDto.stagePaletteIndexes`, ledger `MOB-267`) : une étape sans
/// parcours n'a pas d'échantillon.
///
/// Un sliver épinglé ([PdlPinnedToolbar]), posé sous l'identité du voyage ;
/// la rangée défile seule, la pastille choisie y est amenée à l'écran
/// ([RevealWhenSelected]).
///
/// [selectedStageId] `null` : « Tous ».
class TripStageBar extends ConsumerWidget {
  const TripStageBar({
    super.key,
    required this.trip,
    required this.selectedStageId,
    required this.onSelected,
  });

  final TripDto trip;
  final String? selectedStageId;

  /// Une étape choisie (son id), ou `null` pour « Tous ».
  final ValueChanged<String?> onSelected;

  /// « 2 · sam. 14 » : le rang de l'étape et son jour, dans son fuseau ; le
  /// rang seul sans date lisible.
  static String chipLabel(TripStageDto stage) {
    final DateTime? at = DateTime.tryParse(stage.dateTime);
    if (at == null) return '${stage.stageIndex}';
    return '${stage.stageIndex} · '
        '${AppFormatters.formatStageDay(at, stage.timezone)}';
  }

  /// « Étape 2, Morvan, sam. 14 août » : ce que lit le lecteur d'écran.
  static String chipSemantics(TripStageDto stage) {
    final DateTime? at = DateTime.tryParse(stage.dateTime);
    return 'trips.stageBar.chipSemantics'.tr(
      namedArgs: <String, String>{
        'index': '${stage.stageIndex}',
        'name': stage.name,
        'date': at == null
            ? ''
            : AppFormatters.formatDepartureDate(at, stage.timezone),
      },
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final MapPalette palette = watchMapTrackPalette(context, ref);
    final Map<String, int> paletteIndexes = trip.stagePaletteIndexes;
    return PdlPinnedToolbar(
      child: Semantics(
        key: keys.trip.stageBar,
        label: 'trips.stageBar.label'.tr(),
        container: true,
        child: PdlChipRow(
          children: <Widget>[
            RevealWhenSelected(
              selected: selectedStageId == null,
              child: PdlChip(
                key: keys.trip.allChip,
                label: 'rides.groupBar.all'.tr(),
                selected: selectedStageId == null,
                onTap: () => onSelected(null),
              ),
            ),
            for (final TripStageDto s in trip.orderedStages)
              RevealWhenSelected(
                selected: s.id == selectedStageId,
                child: PdlChip(
                  key: keys.trip.stageChip(s.slug),
                  label: chipLabel(s),
                  semanticLabel: chipSemantics(s),
                  leading: _swatch(s, paletteIndexes[s.id], palette),
                  selected: s.id == selectedStageId,
                  onTap: () => onSelected(s.id),
                ),
              ),
          ],
        ),
      ),
    );
  }

  /// La couleur du tracé de [stage], telle que la carte de « Tous » la
  /// dessine ; rien sans parcours.
  Widget? _swatch(TripStageDto stage, int? index, MapPalette palette) {
    if (index == null) return null;
    final ({Color color, bool dashed}) stroke = palette.multiTrackStroke(index);
    return PdlColorTrack(
      key: keys.trip.stageChipSwatch(stage.slug),
      color: stroke.color,
      dashed: stroke.dashed,
      casing: palette.casing,
    );
  }
}
