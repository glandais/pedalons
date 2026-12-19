import '../../../api/generated/export.dart';
import '../../../core/utils/formatters.dart';
import '../../teams/domain/publication_timing.dart';
import '../providers/trip_detail_provider.dart' show TripTiming;

/// L'étape qu'un calque d'un parcours (Pente, Revêtement) ouvre depuis
/// « Tous » sur la page d'un voyage (ledger `MOB-261`, `tripLayerStage` au
/// site, `WEB-329`) : pendant le voyage ([tripPhase] en cours), l'étape du
/// jour — le jour lu dans le fuseau de l'étape — quand elle a un parcours ;
/// sinon la première étape qui en a un. `null` : aucune étape n'a de
/// parcours. [now] ne sert qu'aux tests.
TripStageDto? tripLayerStage(TripDto trip, {DateTime? now}) {
  final List<TripStageDto> traced = <TripStageDto>[
    for (final TripStageDto s in trip.orderedStages)
      if (s.route != null) s,
  ];
  if (traced.isEmpty) return null;
  if (tripPhase(trip, now: now) == PublicationPhase.underWay) {
    final DateTime at = now ?? DateTime.now();
    for (final TripStageDto s in traced) {
      final DateTime? start = DateTime.tryParse(s.dateTime);
      if (start == null) continue;
      final DateTime day = AppFormatters.toZoneTime(start, s.timezone);
      final DateTime today = AppFormatters.toZoneTime(at, s.timezone);
      if (day.year == today.year &&
          day.month == today.month &&
          day.day == today.day) {
        return s;
      }
    }
  }
  return traced.first;
}
