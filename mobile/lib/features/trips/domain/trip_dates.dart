import 'package:flutter/foundation.dart';

import '../../../core/utils/formatters.dart';
import '../../rides/domain/ride_form.dart';
import 'trip_form.dart';

/// Les dates d'un voyage forment une suite (docs/LEDGER_*.md MOB-281, plan
/// `docs/plans/archive/2026-12-19-feuille-de-voyage.md` §5) : le voyage part
/// avec son étape la plus tôt, changer son départ les décale toutes, et ce qui
/// ne se suit pas est dit, jamais refusé.
///
/// Sans widget : la même règle que `tripDates.ts` au site, tenue par les mêmes
/// treize cas numérotés. Des heures murales partout, chacune lue dans le
/// fuseau de son étape (`zones`, dans l'ordre de la liste) : les jours se
/// comptent sur le calendrier, et seul l'ordre de deux étapes compare des
/// instants.

/// Jours de calendrier de [from] à [to], heures mises à part : du lundi 23 h
/// au mardi 1 h, 1.
int daysBetweenWallTimes(String from, String to) {
  DateTime day(String wall) {
    final DateTime d = parseWallTime(wall)!;
    return DateTime.utc(d.year, d.month, d.day);
  }

  return day(to).difference(day(from)).inDays;
}

DateTime _instantOf(String wall, String zone) =>
    AppFormatters.zoneWallClockToUtc(parseWallTime(wall)!, zone);

/// [wall] de [from] relue dans [to].
String _inZone(String wall, String from, String to) => from == to
    ? wallTimeOf(parseWallTime(wall)!)
    : wallTimeOf(AppFormatters.toZoneTime(_instantOf(wall, from), to));

/// Le rang de l'étape la plus tôt, la première de la liste à égalité ; -1
/// sans étape.
int earliestStageIndex(List<TripStageForm> stages, List<String> zones) =>
    stages.isEmpty ? -1 : dateOrder(stages, zones).first;

/// Le départ que les étapes donnent au voyage : celui de la plus tôt, en heure
/// murale de [tripZone]. `null` sans étape : la date du voyage est la sienne.
String? departureOfStages(
  List<TripStageForm> stages,
  List<String> zones,
  String tripZone,
) {
  final int first = earliestStageIndex(stages, zones);
  return first < 0
      ? null
      : _inZone(stages[first].dateTime, zones[first], tripZone);
}

/// Les étapes quand le voyage part à [departure] (heure murale de [tripZone]) :
/// toutes décalées du même nombre de jours, chacune à son heure ; seule la plus
/// tôt prend une nouvelle heure. Compté depuis le départ que donnent les
/// étapes, pas depuis celui qui était enregistré : le voyage part le jour
/// demandé, même quand les deux ne s'accordaient pas.
({List<TripStageForm> stages, int days}) moveDeparture(
  List<TripStageForm> stages,
  List<String> zones,
  String tripZone,
  String departure,
) {
  final String? current = departureOfStages(stages, zones, tripZone);
  if (current == null) return (stages: stages, days: 0);
  final String next = wallTimeOf(parseWallTime(departure)!);
  final int days = daysBetweenWallTimes(current, next);
  final bool hourChanged = current.substring(11) != next.substring(11);
  final int first = earliestStageIndex(stages, zones);
  return (
    days: days,
    stages: <TripStageForm>[
      for (final (int i, TripStageForm stage) in stages.indexed)
        if (i == first && hourChanged)
          stage.copyWith(dateTime: _inZone(next, tripZone, zones[i]))
        else if (days == 0)
          stage
        else
          stage.copyWith(dateTime: addDaysToWallTime(stage.dateTime, days)),
    ],
  );
}

/// Ce que la date d'une étape dit à côté de celle de la précédente.
@immutable
sealed class StageDateFinding {
  const StageDateFinding();
}

/// C1 : elle part avant la précédente.
class StageBeforePrevious extends StageDateFinding {
  const StageBeforePrevious();
}

/// C2 : elle part le même jour de calendrier.
class StageSameDay extends StageDateFinding {
  const StageSameDay();
}

/// C3 : [days] jours entiers sans étape entre les deux.
class StageGap extends StageDateFinding {
  const StageGap(this.days);

  final int days;

  @override
  bool operator ==(Object other) => other is StageGap && other.days == days;

  @override
  int get hashCode => days.hashCode;
}

/// Un constat par étape, `null` quand elle suit simplement la précédente (et
/// pour la première).
List<StageDateFinding?> stageDateFindings(
  List<TripStageForm> stages,
  List<String> zones,
) => <StageDateFinding?>[
  for (int i = 0; i < stages.length; i++)
    i == 0 ? null : _findingOf(stages, zones, i),
];

StageDateFinding? _findingOf(
  List<TripStageForm> stages,
  List<String> zones,
  int i,
) {
  final String previous = stages[i - 1].dateTime;
  final String date = stages[i].dateTime;
  if (_instantOf(date, zones[i]).isBefore(_instantOf(previous, zones[i - 1]))) {
    return const StageBeforePrevious();
  }
  final int days = daysBetweenWallTimes(previous, date);
  if (days == 0) return const StageSameDay();
  return days > 1 ? StageGap(days - 1) : null;
}

/// L'ordre des étapes par date, en rangs de [stages] ; deux étapes à la même
/// minute gardent le leur. Des rangs plutôt que des étapes : leurs fuseaux et
/// leurs cartes suivent.
List<int> dateOrder(List<TripStageForm> stages, List<String> zones) {
  final List<DateTime> instants = <DateTime>[
    for (final (int i, TripStageForm stage) in stages.indexed)
      _instantOf(stage.dateTime, zones[i]),
  ];
  return List<int>.generate(stages.length, (int i) => i)..sort((int a, int b) {
    final int byDate = instants[a].compareTo(instants[b]);
    return byDate != 0 ? byDate : a.compareTo(b);
  });
}

/// Les étapes [from] et [to] échangées, pas les jours : chacune prend la date
/// de l'autre, sinon le voyage s'enregistrerait dans le désordre
/// (docs/LEDGER_*.md MOB-163).
List<TripStageForm> swapStages(List<TripStageForm> stages, int from, int to) =>
    <TripStageForm>[...stages]
      ..[to] = stages[from].copyWith(dateTime: stages[to].dateTime)
      ..[from] = stages[to].copyWith(dateTime: stages[from].dateTime);

/// C4 : le départ enregistré n'est pas celui que donnent les étapes (un voyage
/// écrit avant la règle), à la minute.
bool departureDiffers(
  String recorded,
  List<TripStageForm> stages,
  List<String> zones,
  String tripZone,
) {
  final String? deduced = departureOfStages(stages, zones, tripZone);
  return deduced != null &&
      deduced.substring(0, 16) !=
          wallTimeOf(parseWallTime(recorded)!).substring(0, 16);
}
