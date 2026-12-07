import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/link_launcher.dart';
import '../../../../keys.dart';
import '../../domain/route_wind.dart';
import '../../domain/trace_legend.dart';
import '../../domain/track_slope_colors.dart';
import '../../domain/track_surfaces.dart';
import '../../domain/track_wind_bars.dart';
import 'route_surface_section.dart';

/// La légende complète de ce qui colore un tracé (docs/LEDGER_*.md MOB-223), le
/// pendant de `TraceLegend` au site : la rampe de la pente ou de la pente
/// équivalente, celle du vent avec ses longueurs, les classes de revêtement
/// présentes, les trois traits d'une retouche. Les crédits des données
/// affichées la ferment : en plein écran, c'est le seul endroit qui les porte.
///
/// Aux couleurs de [tone], le ton du **fond rendu**, celles du tracé.
class TraceLegend extends ConsumerWidget {
  const TraceLegend({super.key, required this.content, required this.tone});

  final TraceLegendContent content;
  final MapTone tone;

  static const String _osmCopyright = 'https://www.openstreetmap.org/copyright';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlTypography t = context.pdlText;
    final MapPalette palette = MapPalette.of(tone);
    final UnitSystem units = ref.watch(unitSystemProvider);
    final TraceLegendContent content = this.content;
    final TextStyle note = t.xs.copyWith(color: context.pdl.textDimmed);

    Widget swatch(Color color, String label, {bool dashed = false}) => Row(
      children: <Widget>[
        PdlColorTrack(
          color: color,
          shape: PdlColorTrackShape.legend,
          casing: palette.casing,
          dashed: dashed,
        ),
        const SizedBox(width: PdlSpacing.chipGap),
        Expanded(
          child: Text(label, style: t.xs.copyWith(color: context.pdl.text)),
        ),
      ],
    );

    final String? title = switch (content) {
      GradeLegend() => 'routes.surfaceDetail.grade'.tr(),
      SurfaceLegend() => 'routes.surfaceDetail.surface'.tr(),
      WindLegend(coloring: WindColoring.difficulty) =>
        'rides.weather.difficulty.legend'.tr(),
      WindLegend() => 'map.legend.windTitle'.tr(),
      RetouchLegend() => null,
    };

    final List<Widget> body = switch (content) {
      GradeLegend() => <Widget>[
        _TraceRamp(content: content, palette: palette, units: units),
      ],
      SurfaceLegend(:final List<TrackDto> tracks) => <Widget>[
        for (final TrackSurfaceShare s in surfaceShares(tracks))
          swatch(
            palette.surface(s.surface),
            trackSurfaceLabel(s.surface),
            dashed: s.surface == TrackSurface.unknown,
          ),
        _CreditLink(
          key: keys.routeDetail.legendSurfaceCredit,
          label: 'routes.surfaceDetail.attribution'.tr(),
          url: _osmCopyright,
        ),
      ],
      RetouchLegend() => <Widget>[
        swatch(palette.track, 'routeRetouch.legend.kept'.tr()),
        swatch(palette.trackChanged, 'routeRetouch.legend.new'.tr()),
        swatch(
          palette.trackMuted,
          'routeRetouch.legend.original'.tr(),
          dashed: true,
        ),
      ],
      WindLegend(
        :final WindColoring coloring,
        :final bool stale,
        :final double? defaultSpeed,
        :final String? scopeNote,
        :final WeatherAttributionDto? attribution,
        :final bool unknownWind,
      ) =>
        <Widget>[
          _TraceRamp(content: content, palette: palette, units: units),
          if (unknownWind)
            swatch(
              palette.slopeNeutral,
              'rides.weather.relativeWindUnknown'.tr(),
            ),
          if (scopeNote != null) Text(scopeNote, style: note),
          Text(
            coloring == WindColoring.difficulty
                ? 'rides.weather.difficulty.explain'.tr()
                : 'rides.weather.mapIntensity'.tr(),
            style: note,
          ),
          if (stale) Text('rides.weather.stale'.tr(), style: note),
          if (defaultSpeed != null)
            Text(
              'rides.weather.mapDefaultSpeed'.tr(
                namedArgs: <String, String>{
                  'speed': AppFormatters.formatSpeed(defaultSpeed, units),
                },
              ),
              style: note,
            ),
          if (attribution != null)
            _CreditLink(
              key: keys.routeDetail.legendWeatherCredit,
              label: 'rides.weather.attribution'.tr(
                namedArgs: <String, String>{'name': attribution.name},
              ),
              url: attribution.url,
            ),
        ],
    };

    return Column(
      key: keys.routeDetail.traceLegend,
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        if (title != null)
          Padding(
            padding: const EdgeInsets.only(bottom: PdlSpacing.badgeGap),
            child: Text(title, style: t.bodyStrong),
          ),
        for (final (int i, Widget child) in body.indexed) ...<Widget>[
          if (i > 0) const SizedBox(height: PdlSpacing.badgeGap),
          child,
        ],
      ],
    );
  }
}

/// Le crédit d'une donnée, en lien, sur la cible de 44 px.
class _CreditLink extends StatelessWidget {
  const _CreditLink({super.key, required this.label, required this.url});

  final String label;
  final String url;

  @override
  Widget build(BuildContext context) => Semantics(
    link: true,
    child: Material(
      type: MaterialType.transparency,
      child: InkWell(
        onTap: () => openLink(context, url),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: PdlMetrics.tapTarget),
          child: Align(
            alignment: AlignmentDirectional.centerStart,
            heightFactor: 1,
            child: Text(
              label,
              style: context.pdlText.xs.copyWith(
                color: context.pdl.textDimmed,
                decoration: TextDecoration.underline,
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

/// La rampe d'un mode et ses repères : −3 à 18 %, ou Dos, Travers, Face avec
/// leurs longueurs.
class _TraceRamp extends StatelessWidget {
  const _TraceRamp({
    required this.content,
    required this.palette,
    required this.units,
    this.position,
  });

  final TraceLegendContent content;
  final MapPalette palette;
  final UnitSystem units;
  final double? position;

  @override
  Widget build(BuildContext context) {
    final TraceLegendContent content = this.content;
    if (content is WindLegend && content.coloring == WindColoring.wind) {
      String label(String wind, double meters) => meters > 0
          ? 'rides.weather.exposure.$wind'.tr(
              namedArgs: <String, String>{
                'distance': AppFormatters.formatDistance(meters, units),
              },
            )
          : 'map.legend.$wind'.tr();
      return PdlColorRamp(
        colors: windRampColors(palette),
        casing: palette.casing,
        position: position,
        ticks: <PdlRampTick>[
          (at: 0, label: label('tail', content.exposure.tail)),
          (at: 0.5, label: label('cross', content.exposure.cross)),
          (at: 1, label: label('head', content.exposure.head)),
        ],
      );
    }
    return PdlColorRamp(
      colors: slopeRampColors(palette),
      casing: palette.casing,
      position: position,
      ticks: <PdlRampTick>[
        (
          at: 0,
          label: 'map.legend.atMost'.tr(
            namedArgs: <String, String>{'grade': '−${-kSlopeRampMin.toInt()}'},
          ),
        ),
        for (final int grade in kSlopeTicks)
          (at: slopeRampPosition(grade.toDouble()), label: '$grade'),
        (
          at: 1,
          label: 'map.legend.atLeast'.tr(
            namedArgs: <String, String>{'grade': '${kSlopeRampMax.toInt()}'},
          ),
        ),
      ],
    );
  }
}

/// L'échelle au-dessus du profil (docs/LEDGER_*.md MOB-223) : la rampe du mode
/// et ses repères, avec un curseur au point survolé. Aucune valeur écrite,
/// l'info-bulle la donne. **Au ton du thème**, comme le graphe qu'elle
/// surmonte ; rien en Revêtement, qui n'a pas d'ordre à poser sur une rampe.
class TraceScale extends ConsumerWidget {
  const TraceScale({
    super.key,
    required this.content,
    required this.samples,
    required this.cursor,
    this.grades,
    this.wind,
  });

  final TraceLegendContent content;
  final ElevationSamples samples;

  /// La distance survolée, en mètres.
  final ValueListenable<double?> cursor;
  final GradeBars? grades;
  final WindBars? wind;

  /// Au-delà, le titre passe au-dessus : la rampe a besoin de la largeur.
  static const double _inlineTextScale = 1.15;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final TraceLegendContent content = this.content;
    if (content is SurfaceLegend || content is RetouchLegend) {
      return const SizedBox.shrink();
    }
    final MapPalette palette = MapPalette.of(
      toneOfBrightness(Theme.of(context).brightness),
    );
    final UnitSystem units = ref.watch(unitSystemProvider);
    // Un mot chacun : le panneau a la phrase entière.
    final Widget title = Text(
      switch (content) {
        WindLegend(coloring: WindColoring.difficulty) =>
          'rides.weather.difficultyMode'.tr(),
        WindLegend() => 'map.legend.wind'.tr(),
        _ => 'routes.surfaceDetail.grade'.tr(),
      },
      style: context.pdlText.xs.copyWith(
        color: context.pdl.text,
        fontWeight: FontWeight.w600,
      ),
    );
    final Widget ramp = ValueListenableBuilder<double?>(
      valueListenable: cursor,
      builder: (BuildContext context, double? meters, _) => _TraceRamp(
        content: content,
        palette: palette,
        units: units,
        position: _position(meters),
      ),
    );
    final bool inline =
        MediaQuery.textScalerOf(context).scale(1) <= _inlineTextScale;
    return Padding(
      key: keys.routeDetail.traceScale,
      padding: const EdgeInsets.only(bottom: PdlSpacing.chipGap),
      child: inline
          ? Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                title,
                const SizedBox(width: PdlSpacing.cardTight),
                Expanded(child: ramp),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[title, ramp],
            ),
    );
  }

  /// La place du point survolé, `null` où la valeur du mode est inconnue.
  double? _position(double? meters) {
    final ElevationBar? bar = meters == null ? null : samples.barAt(meters);
    if (bar == null) return null;
    final int i = samples.bars.indexOf(bar);
    T? at<T>(List<T?>? values) =>
        values != null && i >= 0 && i < values.length ? values[i] : null;
    final TraceLegendContent content = this.content;
    if (content is WindLegend) {
      final double? value = at(wind?.winds) == null ? null : at(wind?.values);
      if (value == null) return null;
      return content.coloring == WindColoring.wind
          ? windRampPosition(value)
          : slopeRampPosition(value);
    }
    final double? grade = at(grades?.grades);
    return grade == null ? null : slopeRampPosition(grade);
  }
}
