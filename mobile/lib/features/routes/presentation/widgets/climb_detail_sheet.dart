import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../domain/climb_sections.dart';
import '../../domain/route_climbs.dart';
import '../../domain/route_difficulty.dart';
import '../../domain/shown_route.dart';
import '../../domain/track_key.dart';
import '../../domain/track_surfaces.dart';
import '../../providers/route_climb_layer_provider.dart';
import 'climb_profile.dart';
import 'route_climbs_section.dart' show climbCategoryLabel;
import 'route_surface_section.dart';

/// Ouvre le détail de la montée n°[number] du parcours [route], en feuille du
/// bas (docs/LEDGER_*.md MOB-264, plan §2) : « ← Montées », son profil par
/// tranches, ses passages raides, ses chiffres et son revêtement.
///
/// [onClosed] est appelé à la fermeture, par quelque geste que ce soit. Un
/// numéro hors liste n'ouvre rien.
Future<void> showClimbDetail(
  BuildContext context, {
  required ShownRoute route,
  required int number,
  TrackKey? trackKey,
  VoidCallback? onClosed,
}) {
  final List<RouteClimbRef> refs = routeClimbRefs(route.tracks);
  if (number < 1 || number > refs.length) {
    onClosed?.call();
    return Future<void>.value();
  }
  // La montée ouverte, lue par les cartes du parcours (vignette et plein
  // écran) qui la dessinent tant que la feuille est là.
  final ProviderContainer container = ProviderScope.containerOf(
    context,
    listen: false,
  );
  if (trackKey != null) {
    container.read(routeOpenClimbProvider(trackKey).notifier).state = number;
  }
  return PdlSheet.show<void>(
    context: context,
    builder: (BuildContext _) => ClimbDetail(route: route, number: number),
  ).whenComplete(() {
    if (trackKey != null) {
      container.read(routeOpenClimbProvider(trackKey).notifier).state = null;
    }
    onClosed?.call();
  });
}

/// Le contenu du détail d'une montée.
class ClimbDetail extends ConsumerStatefulWidget {
  const ClimbDetail({super.key, required this.route, required this.number});

  final ShownRoute route;

  /// À partir de 1, dans l'ordre de la liste des montées.
  final int number;

  @override
  ConsumerState<ClimbDetail> createState() => _ClimbDetailState();
}

class _ClimbDetailState extends ConsumerState<ClimbDetail> {
  late RouteClimbRef _ref;
  late List<ClimbSection> _sections;
  late List<SteepRamp> _ramps;
  late List<ClimbElevationPoint> _points;

  @override
  void initState() {
    super.initState();
    _compute();
  }

  @override
  void didUpdateWidget(ClimbDetail old) {
    super.didUpdateWidget(old);
    if (old.route != widget.route || old.number != widget.number) _compute();
  }

  void _compute() {
    final List<RouteClimbRef> refs = routeClimbRefs(widget.route.tracks);
    _ref = refs[widget.number - 1];
    final ClimbDto climb = _ref.climb;
    final double s = climb.startDistance.toDouble();
    final double e = climb.endDistance.toDouble();
    final List<List<double>> line =
        widget.route.tracks[_ref.trackIndex].line.coordinates;
    _sections = climbSections(climb);
    _points = climbElevationPoints(line, s, e);
    final List<List<double?>> grades = smoothedGrades(widget.route.lines);
    final List<double?> g = <double?>[
      for (final double? v in grades[_ref.trackIndex])
        if (v == null) null else v * 100,
    ];
    final bool measured = line.every((List<double> p) => p.length >= 4);
    _ramps = measured
        ? steepRamps(
            <double>[for (final List<double> p in line) p[3]],
            g,
            _sections,
            s,
            e,
          )
        : const <SteepRamp>[];
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final UnitSystem units = ref.watch(unitSystemProvider);
    final ClimbDto climb = _ref.climb;
    final double s = climb.startDistance.toDouble();
    final double e = climb.endDistance.toDouble();
    final List<TrackDto> tracks = widget.route.tracks;

    final String name = climbDisplayName(climb, number: widget.number);
    final double? footAlt = _points.isEmpty ? null : _points.first.z;
    final double? topAlt = _points.isEmpty ? null : _points.last.z;

    final bool surface =
        surfaceSharesInRange(tracks[_ref.trackIndex], s, e).isNotEmpty ||
        trackSurfacesPending(<TrackDto>[tracks[_ref.trackIndex]]);

    Widget figure(String value, String label) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Text(value, style: t.statValue),
        Text(label, style: t.xs),
      ],
    );

    return PdlSheet(
      key: keys.routeDetail.climbDetailSheet,
      header: _back(context, c, t),
      bodyPadding: const EdgeInsets.only(bottom: PdlSpacing.section),
      body: ListView(
        shrinkWrap: true,
        padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
        children: <Widget>[
          Row(
            children: <Widget>[
              if (climbCategoryLabel(climb.category)
                  case final String label) ...<Widget>[
                PdlBadge(
                  label: label,
                  tone: ClimbCategory.fromJson(climb.category ?? '').tone(c),
                  filled: true,
                  size: PdlBadgeSize.lg,
                ),
                const SizedBox(width: PdlSpacing.chipGap),
              ],
              Expanded(
                child: Text(
                  name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: t.bodyStrong,
                ),
              ),
            ],
          ),
          const SizedBox(height: 2),
          Text(
            'routes.climbRange'.tr(
              namedArgs: <String, String>{
                'from': AppFormatters.formatDistance(_ref.routeStart, units),
                'to': AppFormatters.formatDistance(_ref.routeEnd, units),
              },
            ),
            style: t.mono,
          ),
          const SizedBox(height: PdlSpacing.section),
          PdlSectionHeader(
            title: 'routes.climbDetail.profile'.tr(),
            subsection: true,
          ),
          ClimbProfile(
            start: s,
            end: e,
            points: _points,
            sections: _sections,
            ramps: _ramps,
            offset: _ref.offset,
          ),
          const SizedBox(height: 4),
          Text(
            'routes.climbDetail.profileHint'.tr(),
            style: t.xs.copyWith(color: c.textDimmed),
          ),
          if (_ramps.isNotEmpty) ...<Widget>[
            const SizedBox(height: PdlSpacing.section),
            PdlSectionHeader(
              title: 'routes.climbDetail.ramps'.tr(),
              subsection: true,
            ),
            for (final SteepRamp r in _ramps)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 2),
                child: Text(
                  'routes.climbDetail.ramp'.tr(
                    namedArgs: <String, String>{
                      'grade': ClimbProfile.gradeLabel(r.maxGrade),
                      'length': AppFormatters.formatElevation(r.length, units),
                      'at': AppFormatters.formatDistance(
                        r.at + _ref.offset,
                        units,
                      ),
                    },
                  ),
                  style: t.body,
                ),
              ),
          ],
          const SizedBox(height: PdlSpacing.section),
          Wrap(
            spacing: PdlSpacing.section + 8,
            runSpacing: PdlSpacing.cardTight,
            children: <Widget>[
              figure(
                AppFormatters.formatDistance(e - s, units),
                'routes.climbDetail.length'.tr(),
              ),
              figure(
                AppFormatters.formatElevation(
                  climb.elevationGain.toDouble(),
                  units,
                ),
                'units.elevationGain'.tr(),
              ),
              figure(
                AppFormatters.formatGrade(climb.averageGradient),
                'routes.gradeAverage'.tr(),
              ),
              figure(
                AppFormatters.formatGrade(climb.maxGradient),
                'routes.gradeMax'.tr(),
              ),
              if (footAlt != null)
                figure(
                  AppFormatters.formatAltitude(footAlt, units),
                  'routes.climbDetail.foot'.tr(),
                ),
              if (topAlt != null)
                figure(
                  AppFormatters.formatAltitude(topAlt, units),
                  'routes.climbDetail.top'.tr(),
                ),
            ],
          ),
          if (surface) ...<Widget>[
            const SizedBox(height: PdlSpacing.section),
            PdlSectionHeader(
              title: 'routes.climbDetail.surface'.tr(),
              subsection: true,
            ),
            RouteSurfaceSection(
              tracks: tracks,
              range: (trackIndex: _ref.trackIndex, from: s, to: e),
            ),
          ],
        ],
      ),
    );
  }

  /// « ← Montées » : ferme la feuille et rend la liste.
  Widget _back(BuildContext context, PdlColors c, PdlTypography t) => Align(
    alignment: AlignmentDirectional.centerStart,
    child: Semantics(
      button: true,
      label: 'routes.climbDetail.backLabel'.tr(),
      excludeSemantics: true,
      child: InkWell(
        key: keys.routeDetail.climbDetailBack,
        onTap: () => Navigator.of(context).pop(),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: PdlMetrics.tapTarget),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Icon(PdlIcons.chevronLeft, color: c.primary),
              Text(
                'routes.climbDetail.back'.tr(),
                style: t.button.copyWith(color: c.primary),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
