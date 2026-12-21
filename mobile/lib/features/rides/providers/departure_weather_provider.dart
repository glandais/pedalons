import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';

/// Ce que `GET …/weather/departure` demande : l'équipe, un point et un instant.
typedef DepartureWeatherQuery = ({
  String teamSlug,
  double lat,
  double lon,
  String at,
});

/// La demande pour un point et un instant, comme le site
/// (`departureWeatherParams`) : cinq décimales (~1 m), l'instant ISO à la
/// seconde, en `Z` — deux demandes du même départ ont ainsi la même clé.
DepartureWeatherQuery departureWeatherQuery({
  required String teamSlug,
  required double lat,
  required double lon,
  required DateTime at,
}) {
  double round(double n) => (n * 1e5).roundToDouble() / 1e5;
  return (
    teamSlug: teamSlug,
    lat: round(lat),
    lon: round(lon),
    at: at.toUtc().toIso8601String().replaceFirst(RegExp(r'\.\d{3,6}Z$'), 'Z'),
  );
}

/// Les attentes avant de relire une prévision que le serveur dit `UNAVAILABLE`
/// (il va la chercher) — 3 s, 8 s, 20 s comme le site
/// (`UNAVAILABLE_REREAD_DELAYS_MS`) —, puis on s'arrête : « Réessayer »
/// recommence. Un fournisseur à part pour que les tests les raccourcissent.
final departureWeatherRereadDelaysProvider = Provider<List<Duration>>(
  (Ref ref) => const <Duration>[
    Duration(seconds: 3),
    Duration(seconds: 8),
    Duration(seconds: 20),
  ],
);

/// La prévision à un point et à un instant (`GET …/weather/departure`,
/// réservé à l'organisation, 60 lectures par quart d'heure et par compte) —
/// pour la page d'une sortie en brouillon, dont `GET …/weather` répond
/// `OUT_OF_RANGE` (ledger `MOB-286`, `WEB-371`).
///
/// Tant que le serveur répond `UNAVAILABLE`, la lecture est reprise aux
/// attentes de [departureWeatherRereadDelaysProvider] : le futur reste en
/// cours (« Récupération… »), puis rend la dernière réponse, `UNAVAILABLE`
/// comprise.
final departureWeatherProvider = FutureProvider.autoDispose
    .family<PointWeatherDto, DepartureWeatherQuery>((
      Ref ref,
      DepartureWeatherQuery query,
    ) async {
      final WeatherClient client = ref.watch(weatherClientProvider);
      final List<Duration> delays = ref.watch(
        departureWeatherRereadDelaysProvider,
      );
      bool disposed = false;
      ref.onDispose(() => disposed = true);
      for (int attempt = 0; ; attempt++) {
        final PointWeatherDto dto = await client.getDepartureWeather(
          teamSlug: query.teamSlug,
          at: query.at,
          lat: query.lat,
          lon: query.lon,
        );
        if (WeatherStatus.fromJson(dto.departure.status) !=
                WeatherStatus.unavailable ||
            attempt >= delays.length) {
          return dto;
        }
        await Future<void>.delayed(delays[attempt]);
        if (disposed) return dto;
      }
    });
