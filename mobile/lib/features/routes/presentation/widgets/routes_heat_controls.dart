import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../keys.dart';
import '../../providers/routes_map_style_provider.dart';
import 'route_color_mode_switch.dart';

/// La bascule « Tracés / Chaleur » de la carte d'une équipe
/// (docs/LEDGER_*.md API-216) ; rien pour qui n'a pas droit à la chaleur.
class RoutesMapStyleSwitch extends ConsumerWidget {
  const RoutesMapStyleSwitch({
    super.key,
    required this.teamSlug,
    this.overMap = false,
  });

  final String teamSlug;

  /// Vrai en plein écran, posée sur la carte : sur une surface opaque.
  final bool overMap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlMassStyle? style = ref.watch(routesMapStyleProvider(teamSlug));
    if (style == null) return const SizedBox.shrink();
    final Widget control = MapColorModeSwitch<PdlMassStyle>(
      semanticLabel: 'routes.heat.modeLabel'.tr(),
      value: style,
      onChanged: (PdlMassStyle next) =>
          ref.read(routesMapStyleChoiceProvider(teamSlug).notifier).state =
              next,
      options: <MapColorModeOption<PdlMassStyle>>[
        MapColorModeOption<PdlMassStyle>(
          key: keys.routes.mapModeTracesSegment,
          value: PdlMassStyle.traces,
          label: 'routes.heat.mode.traces'.tr(),
        ),
        MapColorModeOption<PdlMassStyle>(
          key: keys.routes.mapModeHeatSegment,
          value: PdlMassStyle.heat,
          label: 'routes.heat.mode.heat'.tr(),
        ),
      ],
      overMap: overMap,
    );
    if (!overMap) return control;
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 260),
      child: PdlMapFloatingCard(
        padding: const EdgeInsets.all(PdlSpacing.badgeGap),
        child: control,
      ),
    );
  }
}

/// Ce que disent les couleurs de la chaleur, au ton du **fond rendu** — et ce
/// qui manque : un parcours que rien n'a roulé n'est pas sur cette carte.
class RoutesHeatLegend extends StatelessWidget {
  const RoutesHeatLegend({super.key, required this.tone});

  final MapTone tone;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final MapPalette palette = MapPalette.of(tone);
    final List<(int, Color)> stops = palette.heatStops;
    final int last = stops.length - 1;
    return Semantics(
      key: keys.routes.heatLegend,
      container: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          Text(
            'routes.heat.legend'.tr(),
            style: t.xs.copyWith(color: c.text, fontWeight: FontWeight.w600),
          ),
          PdlColorRamp(
            colors: <Color>[for (final (_, Color color) in stops) color],
            casing: palette.casing,
            thinTicks: true,
            ticks: <PdlRampTick>[
              for (final (int i, (int rides, _)) in stops.indexed)
                (
                  at: i / last,
                  label: i == last
                      ? 'routes.heat.atLeast'.tr(
                          namedArgs: <String, String>{'rides': '$rides'},
                        )
                      : '$rides',
                ),
            ],
          ),
          Text(
            'routes.heat.riddenOnly'.tr(),
            style: t.xs.copyWith(color: c.textDimmed),
          ),
        ],
      ),
    );
  }
}
