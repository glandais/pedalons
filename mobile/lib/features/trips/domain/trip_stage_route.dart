import '../../../api/generated/export.dart';
import '../../teams/domain/publication_timing.dart';
import '../providers/trip_detail_provider.dart' show TripTiming;

/// « Parcours à venir » sur une étape (ledgers `MOB-261`, `WEB-346`) : la
/// règle de `stageRouteToCome` au site, celle du groupe d'une sortie
/// (`groupRoutePending`, `WEB-253`) — un voyage **publié** (ni brouillon, ni
/// annulé), une étape pas encore arrivée ([tripStagePhase]), et pas de
/// parcours. Le serveur n'envoie pas d'indicateur : c'est un calcul de chaque
/// client. [now] ne sert qu'aux tests.
bool stageRoutePending(TripDto trip, TripStageDto stage, {DateTime? now}) =>
    trip.status == 'PUBLISHED' &&
    !trip.isCancelled &&
    stage.route == null &&
    tripStagePhase(trip, stage, now: now) != PublicationPhase.finished;
