import 'package:easy_localization/easy_localization.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../domain/ride_weather_display.dart';
import 'ride_weather_widgets.dart';

/// La légende du vent posée sur la carte d'un groupe en mode « Météo »
/// (ledger `MOB-91`) : **en mots**, avec les parts du parcours —
/// « Dos 32 km · Travers 18 km · Face 40 km » —, puis « Prévision ancienne »
/// en `STALE` et « Heures estimées à 25 km/h » quand la vitesse est celle par
/// défaut.
///
/// Le vent colore le tracé en continu (ledger `WEB-245`) : les couleurs de
/// ces parts sont les trois pôles de la rampe, et une note dit que plus la
/// couleur est franche, plus le vent est fort. En mode Difficulté (ledger
/// `WEB-247`), l'échelle « Comme une pente de −3 %, 0, 2… » prend leur place.
///
/// La couleur n'est jamais seule : chaque trait porte son libellé, et un
/// lecteur d'écran entend le résumé de l'exposition. Les parts viennent du
/// serveur (`WeatherLegDto.windExposure`) : l'app ne recalcule rien.
///
/// Elle porte aussi le crédit que la licence des prévisions demande
/// (« Prévisions : Open-Meteo.com », `RideWeatherDto.attribution`, ledger
/// `MOB-92`), en clair : la carte encastrée ne se manipule pas, et un lien de
/// 44 px n'a pas sa place dans une légende posée sur la carte. L'onglet Météo
/// le rend en lien.
///
/// **Elle n'a pas de surface à elle** : elle vit dans la carte du bas
/// (`routeMapBottomLayer`), sous l'interrupteur de mode du plein écran, et
/// c'est cette carte qui la détache de la tuile — une surface unique, que le
/// hero mesure pour poser l'échelle et le crédit au-dessus (ledger
/// `docs/LEDGER_*.md MOB-129`). Posée seule sur une tuile, elle écrirait à
/// même la carte : ne la rendez pas hors de `routeMapBottomLayer`.
class RideWindMapLegend extends StatelessWidget {
  /// La légende d'un leg : un groupe, une sortie solo, une étape.
  RideWindMapLegend({
    super.key,
    required WeatherLegDto leg,
    this.difficulty = false,
    this.compact = false,
    required this.units,
    this.attribution,
    required this.tone,
  }) : exposure = leg.windExposure,
       stale = _isStale(leg),
       defaultSpeed = leg.speedIsDefault ? leg.averageSpeed : null,
       scopeNote = null;

  /// La légende de **plusieurs** legs sur une même carte — les étapes d'un
  /// voyage, chacune colorée par son propre vent (ledger `MOB-94`) : les
  /// parts sont **additionnées** sur les [legs], et [scopeNote] dit sur
  /// lesquelles (« Parts additionnées des 3 étapes »). « Prévision
  /// ancienne » dès qu'un leg l'est ; la vitesse par défaut dès qu'un leg
  /// l'emploie — c'est la même pour tous, celle du serveur.
  RideWindMapLegend.combined({
    super.key,
    required List<WeatherLegDto> legs,
    required this.units,
    required this.scopeNote,
    this.compact = false,
    this.attribution,
    required this.tone,
  }) : exposure = WindExposureDto(
         head: legs.fold(
           0,
           (double s, WeatherLegDto l) => s + l.windExposure.head,
         ),
         cross: legs.fold(
           0,
           (double s, WeatherLegDto l) => s + l.windExposure.cross,
         ),
         tail: legs.fold(
           0,
           (double s, WeatherLegDto l) => s + l.windExposure.tail,
         ),
       ),
       stale = legs.any(_isStale),
       defaultSpeed = legs
           .where((WeatherLegDto l) => l.speedIsDefault)
           .map((WeatherLegDto l) => l.averageSpeed)
           .firstOrNull,
       difficulty = false;

  /// Les mètres de dos, de travers et de face, tels que le serveur les donne.
  final WindExposureDto exposure;

  /// « Prévision ancienne ».
  final bool stale;

  /// La vitesse des heures estimées quand c'est celle par défaut, `null`
  /// sinon.
  final double? defaultSpeed;

  /// Ce que les parts recouvrent, quand ce n'est pas un seul leg.
  final String? scopeNote;

  /// Vrai en mode « Difficulté » (ledger `WEB-247`) : l'échelle des pentes
  /// équivalentes remplace les parts de l'exposition.
  final bool difficulty;

  /// Vrai sur la carte encastrée : les phrases d'explication (l'intensité du
  /// vent, la pente équivalente) sont **repliées** derrière un bouton ⓘ, car
  /// dans une vignette de 260 px de haut elles chasseraient le bouton
  /// « Agrandir » hors de la carte. Le plein écran les écrit toujours ; le
  /// libellé du lecteur d'écran les dit toujours, embarquée ou non.
  final bool compact;

  final UnitSystem units;

  /// Le ton du fond rendu : il choisit les couleurs du vent, celles du tracé.
  final MapTone tone;

  /// Le crédit des prévisions, `null` tant que la réponse ne l'a pas apporté.
  final WeatherAttributionDto? attribution;

  /// Les pentes équivalentes de l'échelle, en %, celles du site.
  static const List<int> _kDifficultyStops = <int>[-3, 0, 2, 4, 6, 8, 12];

  static String _stopLabel(int grade) => 'rides.weather.difficulty.stop'.tr(
    namedArgs: <String, String>{'grade': '$grade'},
  );

  static bool _isStale(WeatherLegDto leg) =>
      rideWeatherViewOf(leg.status, canSeeNoLocation: false) ==
      RideWeatherView.stale;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final MapPalette palette = MapPalette.of(tone);
    final List<(RelativeWind, double)> entries = <(RelativeWind, double)>[
      (RelativeWind.tail, exposure.tail),
      (RelativeWind.cross, exposure.cross),
      (RelativeWind.head, exposure.head),
    ].where(((RelativeWind, double) e) => e.$2 > 0).toList();
    final double? speed = defaultSpeed;

    final String intensityNote = 'rides.weather.mapIntensity'.tr();
    final List<String> notes = <String>[
      ?scopeNote,
      if (!difficulty) intensityNote,
      if (stale) 'rides.weather.stale'.tr(),
      if (speed != null)
        'rides.weather.mapDefaultSpeed'.tr(
          namedArgs: <String, String>{
            'speed': AppFormatters.formatSpeed(speed, units),
          },
        ),
    ];
    final WeatherAttributionDto? credit = attribution;

    return Semantics(
      key: keys.rideGroup.windMapLegend,
      container: true,
      label: <String>[
        if (difficulty) ...<String>[
          'rides.weather.difficulty.legend'.tr(),
          for (final int g in _kDifficultyStops) _stopLabel(g),
          'rides.weather.difficulty.explain'.tr(),
        ] else
          'rides.weather.segmentsSemantics'.tr(
            namedArgs: <String, String>{
              'summary': exposureSummary(exposure, units),
            },
          ),
        ...notes,
        if (credit != null) weatherAttributionLabel(credit),
      ].join('. '),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          ExcludeSemantics(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                if (difficulty) ...<Widget>[
                  Wrap(
                    key: keys.rideGroup.difficultyMapScale,
                    spacing: PdlSpacing.chipGap,
                    runSpacing: PdlSpacing.badgeGap,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: <Widget>[
                      Text(
                        'rides.weather.difficulty.legend'.tr(),
                        style: t.xs.copyWith(color: c.text),
                      ),
                      for (final int grade in _kDifficultyStops)
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: <Widget>[
                            PdlColorTrack(
                              color: palette.difficultyColor(grade.toDouble()),
                              casing: palette.casing,
                              shape: PdlColorTrackShape.legend,
                            ),
                            const SizedBox(width: PdlSpacing.badgeGap),
                            Text(
                              _stopLabel(grade),
                              style: t.xs.copyWith(color: c.text),
                            ),
                          ],
                        ),
                    ],
                  ),
                  if (!compact)
                    Text(
                      'rides.weather.difficulty.explain'.tr(),
                      style: t.xs.copyWith(color: c.textDimmed),
                    ),
                ] else
                  Wrap(
                    spacing: PdlSpacing.chipGap,
                    runSpacing: PdlSpacing.badgeGap,
                    children: <Widget>[
                      for (final (RelativeWind wind, double meters) in entries)
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: <Widget>[
                            PdlColorTrack(
                              color: palette.wind(wind),
                              casing: palette.casing,
                              shape: PdlColorTrackShape.legend,
                            ),
                            const SizedBox(width: PdlSpacing.badgeGap),
                            Text(
                              'rides.weather.exposure.${wind.name}'.tr(
                                namedArgs: <String, String>{
                                  'distance': AppFormatters.formatDistance(
                                    meters,
                                    units,
                                  ),
                                },
                              ),
                              style: t.xs.copyWith(color: c.text),
                            ),
                          ],
                        ),
                    ],
                  ),
                for (final String note in notes)
                  if (!(compact && note == intensityNote))
                    Text(note, style: t.xs.copyWith(color: c.textDimmed)),

                if (credit != null)
                  Text(
                    weatherAttributionLabel(credit),
                    key: keys.rideGroup.windMapCredit,
                    style: t.xs.copyWith(color: c.textDimmed),
                  ),
              ],
            ),
          ),
          if (compact)
            _LegendDetails(
              explanation: difficulty
                  ? 'rides.weather.difficulty.explain'.tr()
                  : intensityNote,
            ),
        ],
      ),
    );
  }
}

/// Le bouton ⓘ de la légende encastrée : il déplie la phrase d'explication
/// que la vignette n'a pas la place d'écrire d'emblée (l'intensité du vent
/// en mode Météo, la pente équivalente en mode Difficulté). Au-dessus de la
/// couche de toucher qui ouvre le plein écran ([PdlMapTapPassThrough]),
/// comme le ⓘ du crédit de la carte. La phrase dépliée est exclue du lecteur
/// d'écran : le libellé de la légende la dit déjà.
class _LegendDetails extends StatefulWidget {
  const _LegendDetails({required this.explanation});

  final String explanation;

  @override
  State<_LegendDetails> createState() => _LegendDetailsState();
}

class _LegendDetailsState extends State<_LegendDetails> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Expanded(
          child: _expanded
              ? Padding(
                  padding: const EdgeInsets.only(top: PdlSpacing.badgeGap),
                  child: ExcludeSemantics(
                    child: Text(
                      widget.explanation,
                      key: keys.rideGroup.windMapLegendDetails,
                      style: t.xs.copyWith(color: c.textDimmed),
                    ),
                  ),
                )
              : const SizedBox.shrink(),
        ),
        PdlMapTapPassThrough(
          child: Semantics(
            button: true,
            expanded: _expanded,
            label: 'rides.weather.legendDetails'.tr(),
            child: InkWell(
              key: keys.rideGroup.windMapLegendToggle,
              onTap: () => setState(() => _expanded = !_expanded),
              borderRadius: PdlRadii.smAll,
              child: SizedBox.square(
                dimension: PdlMetrics.tapTarget,
                child: Icon(PdlIcons.info, size: 18, color: c.textDimmed),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
