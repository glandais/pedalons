import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../../core/pdl/pdl.dart';
import '../../../../../core/theme/pdl_colors.dart';
import '../../../../../core/theme/pdl_icons.dart';
import '../../../../../core/theme/pdl_tokens.dart';
import '../../../../../core/theme/pdl_typography.dart';
import '../../../../../keys.dart';
import '../../../domain/trip_dates.dart';

/// Les constats sur les dates d'un voyage, posés là où ils portent
/// (docs/LEDGER_*.md MOB-281) : ils ne bloquent ni l'enregistrement ni la
/// publication.

Map<String, String> _count(int count) => <String, String>{'count': '$count'};

/// Entre deux cartes d'étapes : l'étape de rang [index] (à partir de zéro) à
/// côté de la précédente. Partir avant elle prévient, et offre le tri ; le même
/// jour ou des jours sans étape se disent seulement : une étape du soir, un
/// jour de repos sont voulus.
class StageDateNotice extends StatelessWidget {
  const StageDateNotice({
    super.key,
    required this.index,
    required this.finding,
    required this.onSort,
  });

  final int index;
  final StageDateFinding finding;

  /// Nul pendant un enregistrement.
  final VoidCallback? onSort;

  @override
  Widget build(BuildContext context) {
    final StageDateFinding finding = this.finding;
    final String text = switch (finding) {
      StageBeforePrevious() => 'trips.editor.dates.beforePrevious'.tr(
        namedArgs: <String, String>{
          'number': '${index + 1}',
          'previous': '$index',
        },
      ),
      StageSameDay() => 'trips.editor.dates.sameDay'.tr(
        namedArgs: <String, String>{'previous': '$index'},
      ),
      StageGap(:final int days) => 'trips.editor.dates.gap'.plural(
        days,
        namedArgs: _count(days),
      ),
    };
    if (finding is StageBeforePrevious) {
      return PdlBanner(
        key: keys.tripEditor.stageFinding(index),
        tone: PdlBannerTone.warn,
        message: text,
        action: PdlButton(
          key: keys.tripEditor.sortStages(index),
          label: 'trips.editor.dates.sort'.tr(),
          variant: PdlButtonVariant.text,
          size: PdlButtonSize.sm,
          enabled: onSort != null,
          onPressed: onSort,
        ),
      );
    }
    return Text(
      key: keys.tripEditor.stageFinding(index),
      text,
      textAlign: TextAlign.center,
      style: context.pdlText.xs.copyWith(color: context.pdl.textDimmed),
    );
  }
}

/// Sous « Départ du voyage » : le départ enregistré qui n'est pas celui de la
/// première étape, puis ce que le dernier changement de départ a décalé, à
/// annuler.
class DepartureNotices extends StatelessWidget {
  const DepartureNotices({
    super.key,
    required this.stageCount,
    required this.shiftedDays,
    required this.onUndo,
    required this.stagesDay,
    required this.onLeaveWithStages,
  });

  final int stageCount;

  /// Zéro : rien n'a été décalé.
  final int shiftedDays;
  final VoidCallback? onUndo;

  /// Le jour de la première étape (« sam. 12 ») quand le départ enregistré en
  /// est un autre, sinon `null`.
  final String? stagesDay;
  final VoidCallback? onLeaveWithStages;

  @override
  Widget build(BuildContext context) {
    final String? day = stagesDay;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        if (day != null)
          Padding(
            padding: const EdgeInsets.only(top: PdlSpacing.chipGap),
            child: PdlBanner(
              key: keys.tripEditor.departureDiffers,
              tone: PdlBannerTone.warn,
              message: 'trips.editor.dates.departureDiffers'.tr(),
              action: PdlButton(
                key: keys.tripEditor.leaveWithStages,
                label: 'trips.editor.dates.leaveWithStages'.tr(
                  namedArgs: <String, String>{'day': day},
                ),
                variant: PdlButtonVariant.text,
                size: PdlButtonSize.sm,
                enabled: onLeaveWithStages != null,
                onPressed: onLeaveWithStages,
              ),
            ),
          ),
        // Toujours là : une région vivante annonce ce qui change en elle, pas
        // son arrivée.
        Semantics(
          liveRegion: true,
          container: true,
          child: shiftedDays == 0
              ? const SizedBox.shrink()
              : Padding(
                  padding: const EdgeInsets.only(top: PdlSpacing.chipGap),
                  child: PdlBanner(
                    key: keys.tripEditor.departureShift,
                    tone: PdlBannerTone.info,
                    icon: PdlIcons.date,
                    message: 'trips.editor.dates.shifted'.plural(
                      stageCount,
                      namedArgs: <String, String>{
                        ..._count(stageCount),
                        'days': 'trips.editor.dates.dayCount'.plural(
                          shiftedDays,
                          namedArgs: _count(shiftedDays),
                        ),
                      },
                    ),
                    action: PdlButton(
                      key: keys.tripEditor.undoShift,
                      label: 'common.cancel'.tr(),
                      variant: PdlButtonVariant.text,
                      size: PdlButtonSize.sm,
                      enabled: onUndo != null,
                      onPressed: onUndo,
                    ),
                  ),
                ),
        ),
      ],
    );
  }
}
