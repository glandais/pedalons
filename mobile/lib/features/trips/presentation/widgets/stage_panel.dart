import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/utils/directions.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/day_box.dart';
import '../../../../core/widgets/detail_stat_tiles.dart';
import '../../../../core/widgets/zone_mention_line.dart';
import '../../../../keys.dart';
import '../../../places/presentation/widgets/place_notes_button.dart';
import '../../../rides/domain/ride_weather_display.dart';
import '../../../rides/presentation/widgets/ride_weather_widgets.dart';
import '../../../rides/presentation/widgets/weather_section.dart';
import '../../../teams/domain/publication_timing.dart';
import '../../providers/trip_detail_provider.dart';
import '../../providers/trip_weather_provider.dart';

// Les pièces du panneau d'une étape (ledger `MOB-261`), sorties de la page
// d'étape pour la vue d'une étape sur la page du voyage : tuiles, bloc de
// départ, section Météo.

/// Les tuiles d'une étape, dans l'ordre du KIT §8 : Distance | Dénivelé
/// positif, puis Durée estimée | Vitesse moyenne ; une tuile sans donnée
/// disparaît — sans durée ni vitesse, une seule ligne. La distance et le
/// dénivelé sont ceux du parcours de l'étape ; la durée, celle que le serveur
/// calcule (`estimatedDurationMinutes`, ledger `API-172`).
List<DetailStatTile> stageStatTiles(TripStageDto stage, UnitSystem units) {
  final RouteDto? route = stage.route;
  return <DetailStatTile>[
    if (route != null) ...<DetailStatTile>[
      DetailStatTile(
        label: 'rides.groupPage.stats.distance'.tr(),
        value: AppFormatters.formatDistance(route.distance, units),
      ),
      DetailStatTile(
        label: 'rides.groupPage.stats.elevation'.tr(),
        value: AppFormatters.formatElevation(route.elevationGain, units),
      ),
    ],
    if (stage.estimatedDurationMinutes != null)
      DetailStatTile(
        label: 'rides.groupPage.stats.estimatedDuration'.tr(),
        value: AppFormatters.formatDurationMinutes(
          stage.estimatedDurationMinutes!,
        ),
      ),
    if (stage.averageSpeed != null)
      DetailStatTile(
        label: 'rides.groupPage.stats.pace'.tr(),
        value: AppFormatters.formatSpeed(stage.averageSpeed!, units),
      ),
  ];
}

/// « Arrivée estimée 11:50 », dans le fuseau de l'étape — `null` sans
/// `estimatedArrival` (pas de parcours ou pas de vitesse, ou une API plus
/// ancienne qui ne le sert pas).
String? stageArrivalLine(TripStageDto stage) {
  final String? at = stage.estimatedArrival;
  if (at == null) return null;
  final DateTime? wall = AppFormatters.tryParseZoneTime(at, stage.timezone);
  if (wall == null) return null;
  return 'rides.groupPage.stats.arrival'.tr(
    namedArgs: <String, String>{'time': AppFormatters.formatTime(wall)},
  );
}

/// Le bloc de départ d'une étape (BRANDING §7.8, ledgers `BRAND-8`,
/// `MOB-114`) : boîte du jour turquoise, « Départ 09:00 », pastille
/// « Demain » avant le départ, « Arrivée estimée 11:50 », la mention de
/// fuseau sur cette heure ; dessous, les lieux de départ et d'arrivée en liens
/// d'itinéraire, avec leurs notes (KIT §8). La boîte dit la date : la ligne
/// atténuée ne la répète pas, le lecteur d'écran la lit.
///
/// **Sans inscription** : on rejoint le voyage, pas l'étape — sur la vue
/// d'une étape, « Rejoindre » est dans l'identité (`WEB-346`). Rien sans date
/// de départ lisible.
class StageDepartureBlock extends StatelessWidget {
  const StageDepartureBlock({
    super.key,
    required this.trip,
    required this.stage,
    this.now,
  });

  final TripDto trip;
  final TripStageDto stage;

  /// Un instant, pour les tests ; maintenant sinon.
  final DateTime? now;

  /// Le bloc a-t-il quelque chose à dire ? Pas sans date lisible.
  static bool shows(TripStageDto stage) =>
      DateTime.tryParse(stage.dateTime) != null;

  @override
  Widget build(BuildContext context) {
    final DateTime? instant = DateTime.tryParse(stage.dateTime);
    if (instant == null) return const SizedBox.shrink();
    final String zone = stage.timezone;
    final DateTime wall = AppFormatters.toZoneTime(instant, zone);

    final String headline = 'rides.departureBlock.departs'.tr(
      namedArgs: <String, String>{'time': AppFormatters.formatTime(wall)},
    );
    final String? relative =
        trip.isCancelled ||
            tripStagePhase(trip, stage, now: now) != PublicationPhase.upcoming
        ? null
        : AppFormatters.formatDepartureRelative(instant, zone, now: now);
    final String date = AppFormatters.formatDepartureDate(
      instant,
      zone,
      now: now,
    );
    final String? arrival = stageArrivalLine(stage);
    final String? mention = AppFormatters.formatZoneMention(instant, zone);

    return PdlDepartureBlock(
      key: keys.trip.stageDepartureBlock,
      dayBox: dayBoxFor(
        wall,
        tone: PublicationType.trip.tone(context.pdl),
        now: now,
      ),
      headline: headline,
      relativeLabel: relative,
      details: <String>[?arrival],
      zoneMention: mention == null
          ? null
          : ZoneMentionLine(instant: instant, zone: zone),
      semanticLabel: <String>[
        headline,
        ?relative,
        date,
        ?arrival,
        ?mention,
      ].join(', '),
      places: <Widget>[
        if (stage.startPlace case final PlaceDetailDto start)
          _placeLink(
            context,
            start,
            PdlPlaceKind.start,
            keys.trip.stageStartPlaceLink,
          ),
        if (stage.endPlace case final PlaceDetailDto end)
          _placeLink(
            context,
            end,
            PdlPlaceKind.end,
            keys.trip.stageEndPlaceLink,
          ),
      ],
    );
  }

  /// Un lieu en lien d'itinéraire ; sans coordonnées ni adresse, un texte
  /// simple.
  Widget _placeLink(
    BuildContext context,
    PlaceDetailDto place,
    PdlPlaceKind kind,
    Key key,
  ) {
    return PdlPlaceRow.link(
      key: key,
      kind: kind,
      name: place.name,
      semanticLabel: 'common.directionsTo'.tr(
        namedArgs: <String, String>{'place': place.name},
      ),
      onTap: placeDirectionsUri(place) != null
          ? () => openPlaceDirections(context, place)
          : null,
      trailing: PlaceNotesButton(
        teamSlug: trip.team.slug,
        placeId: place.id,
        placeName: place.name,
        kind: kind,
        enabled: stage.permissions.canEdit,
      ),
    );
  }
}

/// La météo de [stage] telle que sa section la montre, ou `null` quand la
/// section n'a pas lieu d'être : un voyage annulé (sans même appeler l'API),
/// ou `OUT_OF_RANGE` — le voyage, ou cette étape passé la fin du jour où elle
/// arrive. La seule règle de fin, celle du serveur (ledgers `API-170`,
/// `API-183`) : aucune règle de date ici.
AsyncValue<TripWeatherDto>? watchStageWeather(
  WidgetRef ref,
  TripKey tripKey,
  TripDto trip,
  TripStageDto stage,
) {
  if (trip.isCancelled) return null;
  final AsyncValue<TripWeatherDto> watched = ref.watch(
    tripWeatherProvider(tripKey),
  );
  final TripWeatherDto? read = watched.value;
  final bool over =
      read != null &&
      (weatherIsOutOfRange(read.status) ||
          weatherIsOutOfRange(stageWeatherFor(read, stage.id)?.leg.status));
  return over ? null : watched;
}

/// La météo de [stage] dans la réponse du voyage, si son statut global montre
/// quelque chose.
TripStageWeatherDto? shownStageWeather(TripWeatherDto? dto, String stageId) {
  if (dto == null || !tripWeatherShowsAnything(dto)) return null;
  return stageWeatherFor(dto, stageId);
}

/// La section Météo d'une étape : le départ de l'étape
/// (`TripStageWeatherDto.departure`, à l'heure de son leg), le vent, la frise,
/// la source. « Météo le long du parcours » se replie quand les commentaires
/// suivent. Sans prévision à montrer (étape partie, statut inconnu,
/// `NO_LOCATION` pour qui n'organise pas), le titre et une phrase. Rien quand
/// [watchStageWeather] dit qu'elle n'a pas lieu d'être.
///
/// [cursorEnabled] : la frise pose le réticule sur la carte ([onCheckpointTap],
/// [selectedCheckpoint]) — la page en décide, elle qui tient la carte.
class TripStageWeatherSection extends ConsumerWidget {
  const TripStageWeatherSection({
    super.key,
    required this.tripKey,
    required this.trip,
    required this.stage,
    required this.cursorEnabled,
    this.selectedCheckpoint,
    this.onCheckpointTap,
  });

  final TripKey tripKey;
  final TripDto trip;
  final TripStageDto stage;
  final bool cursorEnabled;
  final int? selectedCheckpoint;
  final ValueChanged<WeatherCheckpointDto>? onCheckpointTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final AsyncValue<TripWeatherDto>? state = watchStageWeather(
      ref,
      tripKey,
      trip,
      stage,
    );
    if (state == null) return const SizedBox.shrink();
    void retry() => ref.invalidate(tripWeatherProvider(tripKey));
    final String empty = 'trips.weather.emptyMessage'.tr();
    return state.when(
      loading: () => const Padding(
        padding: EdgeInsets.fromLTRB(
          PdlSpacing.section,
          PdlSpacing.detailSectionGap,
          PdlSpacing.section,
          0,
        ),
        child: PdlSkeleton(height: 120, borderRadius: PdlRadii.cardAll),
      ),
      error: (Object _, StackTrace _) => WeatherSection(
        view: RideWeatherView.unavailable,
        timezone: stage.timezone,
        onRetry: retry,
      ),
      data: (TripWeatherDto dto) {
        final TripStageWeatherDto? stageWeather = shownStageWeather(
          dto,
          stage.id,
        );
        if (stageWeather == null) {
          return WeatherSection(
            view: RideWeatherView.hidden,
            timezone: stage.timezone,
            emptyMessage: empty,
          );
        }
        final WeatherLegDto leg = stageWeather.leg;
        final String? fetchedAt = leg.fetchedAt ?? dto.fetchedAt;
        final String? availableFrom =
            leg.availableFrom ?? stageWeather.summary?.availableFrom;
        return WeatherSection(
          view: rideWeatherViewOf(
            leg.status,
            canSeeNoLocation: watchCanSeeWeatherNoLocation(
              ref,
              tripKey.teamSlug,
            ),
          ),
          timezone: stage.timezone,
          departure: stageWeather.departure,
          departureAt: leg.startTime,
          leg: leg,
          attribution: dto.attribution,
          fetchedAt: fetchedAt == null ? null : DateTime.tryParse(fetchedAt),
          availableFrom: availableFrom == null
              ? null
              : DateTime.tryParse(availableFrom),
          collapsed: stage.commentCount != null,
          speedDefaultKey: 'trips.weather.legSpeedDefault',
          noLocationMessage: 'trips.weather.noLocation'.tr(),
          emptyMessage: empty,
          onRetry: retry,
          onCheckpointTap: cursorEnabled ? onCheckpointTap : null,
          selectedCheckpoint: cursorEnabled ? selectedCheckpoint : null,
        );
      },
    );
  }
}
