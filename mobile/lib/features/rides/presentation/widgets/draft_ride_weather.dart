import 'package:dio/dio.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/logging/client_error.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../keys.dart';
import '../../domain/ride_weather_display.dart';
import '../../providers/departure_weather_provider.dart';
import '../../providers/ride_group_selection_provider.dart';
import 'weather_section.dart';

/// « Météo au départ » sur la page d'une sortie **en brouillon**, pour qui peut
/// la modifier (ledger `MOB-286`, le pendant de `DraftRideWeather` du site,
/// `WEB-371`) : `GET …/rides/{slug}/weather` répond `OUT_OF_RANGE` à un
/// brouillon — ses parcours ne sont échantillonnés qu'à la publication —, la
/// page lit donc ce que lit le formulaire, la prévision en **un point** :
/// le lieu de départ, sinon le début du parcours du premier groupe qui en a un.
/// Sans l'un ni l'autre, rien.
///
/// [DraftRideWeather.shows] dit si la page la pose : un brouillon, que la
/// personne peut modifier — l'endpoint est réservé à l'organisation.
class DraftRideWeather extends ConsumerWidget {
  const DraftRideWeather({super.key, required this.ride});

  final RideDto ride;

  static bool shows(RideDto ride) =>
      ride.status == 'DRAFT' && !ride.deleted && ride.permissions.canEdit;

  /// Le point de la prévision, et d'où il vient : le lieu de départ, sinon le
  /// début du parcours du premier groupe qui en a un (`null` tant que son
  /// tracé n'est pas lu).
  ({GeoPoint point, String? routeName})? _point(WidgetRef ref) {
    final GeoPoint? place = _geoPointOf(ride.startPlace?.geometry);
    if (place != null) return (point: place, routeName: null);
    final String? routeSlug = ride.groups
        .map((RideGroupDto g) => g.routeSlug)
        .nonNulls
        .firstOrNull;
    if (routeSlug == null) return null;
    final RouteDetailDto? route = ref
        .watch(
          rideRouteGeometryProvider(
            RouteRef(
              teamSlug: ride.team.slug,
              rideSlug: ride.slug,
              routeSlug: routeSlug,
            ),
          ),
        )
        .value;
    final GeoPoint? start = _geoPointOf(route?.start);
    return start == null ? null : (point: start, routeName: route!.name);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final DateTime? at = DateTime.tryParse(ride.dateTime);
    final ({GeoPoint point, String? routeName})? start = at == null
        ? null
        : _point(ref);
    if (at == null || start == null) return const SizedBox.shrink();
    final DepartureWeatherQuery query = departureWeatherQuery(
      teamSlug: ride.team.slug,
      lat: start.point.lat,
      lon: start.point.lng,
      at: at,
    );
    final AsyncValue<PointWeatherDto> state = ref.watch(
      departureWeatherProvider(query),
    );
    void retry() => ref.invalidate(departureWeatherProvider(query));

    // « Réessayer » se voit : l'attente reprend, plutôt que l'échec resté à
    // l'écran pendant les relectures. Une prévision affichée, elle, y reste.
    final bool failed =
        state.hasError ||
        WeatherStatus.fromJson(state.value?.departure.status ?? '') ==
            WeatherStatus.unavailable;
    final Widget body = state.when(
      skipLoadingOnRefresh: !failed,
      loading: () => _Pending(key: keys.ride.draftWeatherPending),
      error: (Object error, StackTrace stackTrace) {
        // Le plafond de lectures a son mot ; le reste se lit comme `UNAVAILABLE`.
        if (error is DioException &&
            backendErrorCode(error) == 'DEPARTURE_WEATHER_RATE_LIMITED') {
          return _Message(
            text: getErrorMessage(error, stackTrace),
            onRetry: retry,
          );
        }
        return WeatherSection(
          view: RideWeatherView.unavailable,
          timezone: ride.timezone,
          onRetry: retry,
        );
      },
      data: (PointWeatherDto dto) {
        final RideWeatherView view = rideWeatherViewOf(
          dto.departure.status,
          canSeeNoLocation: true,
        );
        final bool past =
            WeatherStatus.fromJson(dto.departure.status) ==
            WeatherStatus.outOfRange;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            WeatherSection(
              view: view,
              timezone: ride.timezone,
              departure: dto.departure,
              departureAt: ride.dateTime,
              departureOnly: true,
              attribution: dto.attribution,
              fetchedAt: dto.departure.fetchedAt == null
                  ? null
                  : DateTime.tryParse(dto.departure.fetchedAt!),
              availableFrom: dto.availableFrom == null
                  ? null
                  : DateTime.tryParse(dto.availableFrom!),
              emptyMessage: past ? 'rides.weather.draftPast'.tr() : null,
              onRetry: retry,
            ),
            if (view == RideWeatherView.forecast ||
                view == RideWeatherView.stale)
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  PdlSpacing.section,
                  PdlSpacing.chipGap,
                  PdlSpacing.section,
                  0,
                ),
                child: Text(
                  start.routeName == null
                      ? 'rides.weather.draftHint'.tr()
                      : 'rides.weather.draftRouteStartHint'.tr(
                          namedArgs: <String, String>{'name': start.routeName!},
                        ),
                  key: keys.ride.draftWeatherHint,
                  style: context.pdlText.xs,
                ),
              ),
          ],
        );
      },
    );
    return KeyedSubtree(key: keys.ride.draftWeather, child: body);
  }
}

GeoPoint? _geoPointOf(GeoJsonPoint? point) {
  final List<double>? c = point?.coordinates;
  if (c == null || c.length < 2 || !c[0].isFinite || !c[1].isFinite) {
    return null;
  }
  return GeoPoint(lng: c[0], lat: c[1]);
}

/// « Météo », puis « Récupération de la prévision en cours… ».
class _Pending extends StatelessWidget {
  const _Pending({super.key});

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    return DetailSection(
      title: 'rides.weather.title'.tr(),
      child: Row(
        children: <Widget>[
          const SizedBox.square(
            dimension: 16,
            child: CircularProgressIndicator(strokeWidth: 2),
          ),
          const SizedBox(width: PdlSpacing.chipGap),
          Expanded(
            child: Text(
              'rides.weather.draftPending'.tr(),
              style: context.pdlText.sub.copyWith(color: c.textDimmed),
            ),
          ),
        ],
      ),
    );
  }
}

/// « Météo », puis une phrase et « Réessayer ».
class _Message extends StatelessWidget {
  const _Message({required this.text, required this.onRetry});

  final String text;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => DetailSection(
    title: 'rides.weather.title'.tr(),
    child: Row(
      children: <Widget>[
        Expanded(child: Text(text, style: context.pdlText.sub)),
        PdlButton(
          label: 'common.retry'.tr(),
          variant: PdlButtonVariant.text,
          size: PdlButtonSize.sm,
          onPressed: onRetry,
        ),
      ],
    ),
  );
}
