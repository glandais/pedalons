import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../gpxtools/domain/weather_arrival.dart';

/// Combien de relectures au plus pour une sortie ou un voyage : la fenêtre
/// du site et de l'aperçu ([kWeatherArrivalGiveUp]) à la cadence de
/// [kWeatherArrivalInterval].
final int kWeatherRereadMax =
    kWeatherArrivalGiveUp.inMilliseconds ~/
    kWeatherArrivalInterval.inMilliseconds;

/// Le compte des relectures d'une page, tenu hors du fournisseur de météo
/// pour survivre à ses invalidations. `autoDispose` : il disparaît avec les
/// écrans, et la fenêtre de 3 min repart à leur ouverture suivante.
///
/// Elle repart aussi dès que la météo n'est plus en attente, et quand la sortie
/// ou le voyage est réécrit (`notifyRideChanged`, `notifyTripChanged`
/// invalident ce fournisseur) : sans cela, un détail resté ouvert sous
/// l'éditeur pouvait avoir consommé ses relectures avant l'enregistrement, et
/// la météo des nouveaux tracés n'était plus relue (ledger `MOB-209`).
class WeatherRereadWindow {
  int rereads = 0;
}

final weatherRereadWindowProvider = Provider.autoDispose
    .family<WeatherRereadWindow, String>(
      (Ref ref, String key) => WeatherRereadWindow(),
    );

/// Une prévision pas encore arrivée : le statut global est `UNAVAILABLE`
/// (cache vide), ou, hors `OUT_OF_RANGE`, `NOT_YET_AVAILABLE` et
/// `NO_LOCATION`, l'un des tracés (groupe, étape) ou des départs l'est,
/// comme sur le site (`weatherPending`). Ni `OK`, ni `STALE`,
/// ni les statuts qui ne viendront pas d'eux-mêmes ne relisent.
bool weatherStillArriving(String status, Iterable<String> partStatuses) {
  final String? unavailable = WeatherStatus.unavailable.json;
  if (status == unavailable) return true;
  return switch (WeatherStatus.fromJson(status)) {
    WeatherStatus.ok ||
    WeatherStatus.stale => partStatuses.contains(unavailable),
    _ => false,
  };
}

/// À appeler **au début** du fournisseur de météo (avant son `await`) :
/// `watch` garde le compte vivant à travers les invalidations de la relecture.
WeatherRereadWindow watchRereadWindow(Ref ref, String windowKey) =>
    ref.watch(weatherRereadWindowProvider(windowKey));

/// À appeler en fin de fournisseur de météo, sur la valeur lue : tant qu'elle
/// [arriving], le fournisseur se relit tout seul toutes les
/// [kWeatherArrivalInterval], [kWeatherRereadMax] fois au plus depuis la
/// première lecture indisponible de la page. « Réessayer » reste là ensuite.
void rereadWhileArriving(
  Ref ref,
  WeatherRereadWindow window, {
  required bool arriving,
}) {
  // Après l'`await` du fournisseur, la `Ref` a pu être jetée (écran quitté)
  // ou remplacée (« Réessayer », invalidation) : `onDispose` y lèverait.
  if (!ref.mounted) return;
  if (!arriving) {
    window.rereads = 0;
    return;
  }
  if (window.rereads >= kWeatherRereadMax) return;
  final Timer timer = Timer(kWeatherArrivalInterval, () {
    if (!ref.mounted) return;
    window.rereads++;
    ref.invalidateSelf();
  });
  ref.onDispose(timer.cancel);
}
