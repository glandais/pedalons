import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../keys.dart';
import '../../providers/trip_detail_provider.dart';

/// D'un fil à l'autre sur la page d'un voyage (ledger `MOB-261`,
/// `TripThreadLinks` au site, `WEB-329`), posé au-dessus du fil montré :
///
/// * sur la vue d'une étape ([stage]), « Ce fil est celui de l'étape. » et
///   le lien vers le fil du voyage, avec son compte quand il en a, comme au
///   site (« Commentaires du voyage (3) ») — rien quand on ne peut pas le
///   lire (`TripDto.commentCount` absent) ;
/// * sur « Tous » ([stage] nul), « Chaque étape a aussi son fil : » et un lien
///   par étape qui a des commentaires, « 2 · Morvan (3) » — rien sans aucune.
///
/// [onOpen] reçoit l'id de l'étape dont ouvrir le fil, `null` pour celui du
/// voyage : la page change de vue et y descend.
class TripThreadLinks extends StatelessWidget {
  const TripThreadLinks({
    super.key,
    required this.trip,
    required this.stage,
    required this.onOpen,
  });

  final TripDto trip;

  /// L'étape dont le fil est montré ; `null` : celui du voyage (« Tous »).
  final TripStageDto? stage;

  final ValueChanged<String?> onOpen;

  /// Y a-t-il un lien à poser ?
  static bool shows(TripDto trip, TripStageDto? stage) => stage != null
      ? trip.commentCount != null
      : trip.stages.any((TripStageDto s) => (s.commentCount ?? 0) > 0);

  @override
  Widget build(BuildContext context) {
    if (!shows(trip, stage)) return const SizedBox.shrink();
    final PdlTypography t = context.pdlText;
    final Text lead = Text(
      stage != null
          ? 'trips.comments.stageThread'.tr()
          : 'trips.comments.stageThreads'.tr(),
      style: t.sub.copyWith(color: context.pdl.textDimmed),
    );
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: PdlSpacing.badgeGap,
      children: <Widget>[
        lead,
        if (stage != null)
          _link(
            key: keys.trip.tripThreadLink,
            label: switch (trip.commentCount) {
              final int count when count > 0 =>
                'trips.comments.tripTitleCount'.tr(
                  namedArgs: <String, String>{'count': '$count'},
                ),
              _ => 'trips.comments.tripTitle'.tr(),
            },
            onPressed: () => onOpen(null),
          )
        else
          for (final TripStageDto s in trip.orderedStages)
            if ((s.commentCount ?? 0) > 0)
              _link(
                key: keys.trip.stageThreadLink(s.slug),
                label: 'trips.comments.stageThreadLink'.tr(
                  namedArgs: <String, String>{
                    'index': '${s.stageIndex}',
                    'name': s.name,
                    'count': '${s.commentCount}',
                  },
                ),
                onPressed: () => onOpen(s.id),
              ),
      ],
    );
  }

  Widget _link({
    required Key key,
    required String label,
    required VoidCallback onPressed,
  }) => PdlButton(
    key: key,
    label: label,
    variant: PdlButtonVariant.text,
    size: PdlButtonSize.sm,
    onPressed: onPressed,
  );
}
