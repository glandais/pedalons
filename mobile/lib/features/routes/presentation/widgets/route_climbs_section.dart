import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/preferences/user_preferences_provider.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../domain/route_climbs.dart';

/// « Cols et montées (N) », au singulier pour une seule montée (`MOB-45`).
///
/// `TrackDto.climbs` **existe au contrat et n'avait jamais été lu** par le
/// mobile : cette section l'active.
///
/// Une montée porte le nom du waypoint que l'auteur du parcours a posé à son
/// sommet (`ClimbDto.name`, `docs/LEDGER_*.md API-10`) ; sans lui, « Montée N »,
/// dérivé de l'index. Le serveur ne devine rien d'autre : inventer un toponyme
/// à partir de la position serait une donnée fausse.
class RouteClimbsSection extends ConsumerWidget {
  const RouteClimbsSection({
    super.key,
    required this.refs,
    this.onOpenClimb,
    this.showHeader = true,
    this.rowKey,
  });

  /// Les montées du parcours (`routeClimbRefs`) : leur numéro, et leurs km
  /// comptés depuis son départ, même sur une deuxième piste (ledger `MOB-265`).
  final List<RouteClimbRef> refs;

  /// Le titre « Cols et montées (N) » ; faux quand l'écran le pose déjà
  /// (`DetailSection` de la fiche parcours, compte à droite).
  final bool showHeader;

  /// Ouvre le détail de la montée n°[number] (à partir de 1, dans l'ordre de
  /// [refs]) : docs/LEDGER_*.md MOB-264.
  final ValueChanged<int>? onOpenClimb;

  /// La clé de la ligne n°n ; `keys.routeDetail.climbRow` par défaut. Les
  /// sections empilées de « Tous » (ledger `MOB-266`) en donnent à chacune les
  /// siennes : deux listes d'une même page n'ont pas de clés en double.
  final ValueKey<String> Function(int n)? rowKey;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (refs.isEmpty) return const SizedBox.shrink();

    final PdlColors c = context.pdl;
    final UnitSystem units = ref.watch(unitSystemProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        if (showHeader)
          PdlSectionHeader(
            title: 'routes.climbs'.plural(refs.length),
            padding: const EdgeInsets.only(bottom: 4),
          ),
        for (final RouteClimbRef r in refs)
          PdlClimbRow(
            key: (rowKey ?? keys.routeDetail.climbRow)(r.number),
            // Les badges de catégorie sont la **seule** série rendue en aplat
            // de la charte : HC raisin jusqu'à Cat.4 vert, Cat.3 à texte
            // sombre parce que le jaune ne porte pas de blanc.
            categoryLabel: climbCategoryLabel(r.climb.category),
            categoryTone: ClimbCategory.fromJson(r.climb.category ?? '')
                .tone(c),
            name:
                r.climb.name ??
                'routes.climbNumber'.tr(
                  namedArgs: <String, String>{'index': '${r.number}'},
                ),
            range: 'routes.climbRange'.tr(
              namedArgs: <String, String>{
                'from': AppFormatters.formatDistance(r.routeStart, units),
                'to': AppFormatters.formatDistance(r.routeEnd, units),
              },
            ),
            figures: <PdlClimbFigure>[
              PdlClimbFigure(
                value: AppFormatters.formatElevation(
                  r.climb.elevationGain.toDouble(),
                  units,
                ),
                label: 'units.elevationGain'.tr(),
              ),
              PdlClimbFigure(
                value: AppFormatters.formatGrade(r.climb.averageGradient),
                label: 'routes.gradeAverage'.tr(),
              ),
              PdlClimbFigure(
                value: AppFormatters.formatGrade(r.climb.maxGradient),
                label: 'routes.gradeMax'.tr(),
              ),
            ],
            showDivider: r != refs.last,
            onTap: onOpenClimb == null ? null : () => onOpenClimb!(r.number),
          ),
      ],
    );
  }
}

/// « HC », « Cat. 1 »… `category` nulle signifie « non catégorisée » : la
/// montée existe, le serveur ne lui a pas donné de rang.
String climbCategoryLabel(String? category) => switch (category) {
  'HC' => 'routes.climbCategory.hc'.tr(),
  'CAT1' => 'routes.climbCategory.cat1'.tr(),
  'CAT2' => 'routes.climbCategory.cat2'.tr(),
  'CAT3' => 'routes.climbCategory.cat3'.tr(),
  'CAT4' => 'routes.climbCategory.cat4'.tr(),
  _ => 'routes.climbCategory.none'.tr(),
};
