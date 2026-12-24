import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/map_colors.generated.dart';
import '../../../../core/theme/map_palette.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/link_launcher.dart';
import '../../../../core/widgets/detail_source_button.dart';
import '../../../../keys.dart';
import '../../domain/track_surfaces.dart';

/// Le libellé d'une classe (`MOB-81`, `MOB-305`) — ceux du site.
String trackClassLabel(TrackClass c) => switch (c) {
  TrackClass.calm => 'routes.surfaceDetail.traffic.calm'.tr(),
  TrackClass.moderate => 'routes.surfaceDetail.traffic.moderate'.tr(),
  TrackClass.busy => 'routes.surfaceDetail.traffic.busy'.tr(),
  TrackClass.heavy => 'routes.surfaceDetail.traffic.heavy'.tr(),
  TrackClass.paved => 'routes.surfaceDetail.class.paved'.tr(),
  TrackClass.pavedRough => 'routes.surfaceDetail.class.pavedRough'.tr(),
  TrackClass.gravel => 'routes.surfaceDetail.class.gravel'.tr(),
  TrackClass.dirt => 'routes.surfaceDetail.class.dirt'.tr(),
  TrackClass.path => 'routes.surfaceDetail.class.path'.tr(),
  TrackClass.offNetwork => 'routes.surfaceDetail.class.offNetwork'.tr(),
  TrackClass.unknown => 'routes.surfaceDetail.class.unknown'.tr(),
};

/// La part d'une classe, arrondie à l'unité, « < 1 % » sous 0,5 % (règle du
/// site).
String trackSurfaceShareLabel(double share) {
  final double percent = share * 100;
  if (percent < 0.5) return 'routes.surfaceDetail.shareBelowOne'.tr();
  return 'routes.surfaceDetail.share'.tr(
    namedArgs: <String, String>{'share': percent.round().toString()},
  );
}

/// Les couleurs des barres du profil en mode revêtement, mémorisées : le
/// painter les compare par identité, il repeindrait sinon à chaque `build`.
class TrackSurfaceBarColors {
  List<TrackClass?>? _bars;
  MapTone? _tone;
  List<Color?>? _barColors;

  /// Recalculées seulement si les classes ou le thème changent. Le profil se
  /// pose sur l'interface : la palette est celle du **ton du thème** [tone].
  List<Color?> of(List<TrackClass?> bars, MapTone tone) {
    if (identical(bars, _bars) && tone == _tone) return _barColors!;
    _bars = bars;
    _tone = tone;
    final MapPalette palette = MapPalette.of(tone);
    return _barColors = <Color?>[
      for (final TrackClass? c in bars) c?.color(palette),
    ];
  }
}

/// Le revêtement le long du parcours, sur la fiche et sur l'étape (`MOB-81`, `MOB-82`) : la barre de répartition, sa légende et
/// l'attribution OpenStreetMap. La bascule Pente / Revêtement n'est plus ici :
/// c'est l'interrupteur unique sous la carte (`RouteColorModeSwitch`, ledger
/// `MOB-105`).
///
/// Ne rend rien sans revêtement ; une ligne d'attente tant qu'il se calcule.
///
/// Avec [sourceInfoKey] — les écrans de détail refondus (ledger `MOB-134`,
/// maquette `groupe-mobile-cible`) —, l'attribution quitte le pied de la
/// section pour un bouton ⓘ au bout de la légende, qui ouvre une feuille
/// courte portant la même mention et son lien.
class RouteSurfaceSection extends StatelessWidget {
  const RouteSurfaceSection({
    super.key,
    required this.tracks,
    this.sourceInfoKey,
    this.range,
  });

  final List<TrackDto> tracks;

  /// Restreint la répartition à un intervalle d'une piste — le détail d'une
  /// montée (docs/LEDGER_*.md MOB-264) : la piste, puis les mètres de début et
  /// de fin dans sa mesure `M`. `null` : tout le parcours.
  final ({int trackIndex, double from, double to})? range;

  /// La clé du bouton ⓘ ; `null` : l'attribution en lien sous la légende.
  final Key? sourceInfoKey;

  static const String _copyright = 'https://www.openstreetmap.org/copyright';

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;

    final ({int trackIndex, double from, double to})? range = this.range;
    final List<TrackSurfaceShare> shares = range == null
        ? surfaceShares(tracks)
        : range.trackIndex < 0 || range.trackIndex >= tracks.length
        ? const <TrackSurfaceShare>[]
        : surfaceSharesInRange(tracks[range.trackIndex], range.from, range.to);

    // Une montée se juge sur **sa** piste : une autre piste prête ne dit rien
    // du revêtement de celle-ci (comme `ClimbDetail.tsx`).
    final List<TrackDto> scope = range == null
        ? tracks
        : range.trackIndex < 0 || range.trackIndex >= tracks.length
        ? const <TrackDto>[]
        : <TrackDto>[tracks[range.trackIndex]];
    if (!hasTrackSurfaces(scope) || shares.isEmpty) {
      if (hasTrackSurfaces(scope)) return const SizedBox.shrink();
      if (!trackSurfacesPending(scope)) return const SizedBox.shrink();
      return Text(
        'routes.surfaceDetail.pending'.tr(),
        key: keys.routeDetail.surfacePending,
        style: t.xs.copyWith(color: c.textDimmed),
      );
    }

    final MapPalette palette = MapPalette.of(
      toneOfBrightness(Theme.of(context).brightness),
    );
    final List<String> labels = <String>[
      for (final TrackSurfaceShare s in shares)
        '${trackClassLabel(s.trackClass)} ${trackSurfaceShareLabel(s.share)}',
    ];

    final Widget legend = PdlLegendRow(
      padding: EdgeInsets.zero,
      wrap: true,
      entries: <PdlLegendEntry>[
        for (int i = 0; i < shares.length; i++)
          PdlLegendEntry(
            color: shares[i].trackClass.color(palette),
            label: labels[i],
            dashed: shares[i].trackClass.dashed,
          ),
      ],
    );

    // Sous la légende, comme au site.
    final Widget? trafficHint =
        shares.any((TrackSurfaceShare s) => s.trackClass.traffic != null)
        ? Padding(
            padding: const EdgeInsets.only(top: PdlSpacing.badgeGap),
            child: Text(
              'routes.surfaceDetail.trafficHint'.tr(),
              key: keys.routeDetail.trafficHint,
              style: t.xs.copyWith(color: c.textDimmed),
            ),
          )
        : null;

    return Column(
      key: keys.routeDetail.surfaceSection,
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        SizedBox(
          width: double.infinity,
          child: PdlSegmentBar(
            key: keys.routeDetail.surfaceBar,
            semanticLabel: labels.join(', '),
            entries: <PdlSegmentBarEntry>[
              for (final TrackSurfaceShare s in shares)
                PdlSegmentBarEntry(
                  extent: s.length,
                  color: s.trackClass.color(palette),
                ),
            ],
          ),
        ),
        const SizedBox(height: PdlSpacing.chipGap),
        if (sourceInfoKey == null) ...<Widget>[
          legend,
          ?trafficHint,
          Semantics(
            link: true,
            child: InkWell(
              key: keys.routeDetail.surfaceAttribution,
              onTap: () => openLink(context, _copyright),
              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  minHeight: PdlMetrics.tapTarget,
                ),
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    'routes.surfaceDetail.attribution'.tr(),
                    style: t.xs.copyWith(color: c.textDimmed),
                  ),
                ),
              ),
            ),
          ),
        ] else ...<Widget>[
          Row(
            children: <Widget>[
              Expanded(child: legend),
              DetailSourceButton(
                key: sourceInfoKey,
                semanticLabel: 'routes.surfaceDetail.sourceTitle'.tr(),
                onPressed: () => showDetailSourceSheet(
                  context,
                  title: 'routes.surfaceDetail.sourceTitle'.tr(),
                  text: 'routes.surfaceDetail.sourceText'.tr(),
                  linkLabel: 'routes.surfaceDetail.attribution'.tr(),
                  url: _copyright,
                ),
              ),
            ],
          ),
          ?trafficHint,
        ],
      ],
    );
  }
}
