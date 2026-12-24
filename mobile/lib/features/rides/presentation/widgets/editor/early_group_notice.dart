import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../../core/pdl/pdl.dart';
import '../../../../../core/utils/formatters.dart';
import '../../../../../keys.dart';
import '../../../domain/ride_form.dart';

/// Un groupe qui part avant l'heure de la sortie (docs/LEDGER_*.md MOB-306) :
/// signalé, avec un bouton pour avancer la sortie. Les groupes sans heure
/// propre partent avec elle, et sont nommés avant que le bouton soit touché.
class EarlyGroupNotice extends StatelessWidget {
  const EarlyGroupNotice({
    super.key,
    required this.groups,
    required this.names,
    required this.onMove,
  });

  final EarlyGroups groups;

  /// Le nom de chaque groupe du formulaire, dans son ordre.
  final List<String> names;

  /// Reçoit la nouvelle heure de la sortie, « HH:mm ».
  final ValueChanged<String>? onMove;

  static String _time(String hhmm) => AppFormatters.formatTime(
    DateTime(
      2000,
      1,
      1,
      int.parse(hhmm.substring(0, 2)),
      int.parse(hhmm.substring(3, 5)),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final String? proposed = groups.proposedTime;
    return PdlBanner(
      key: keys.rideEditor.earlyGroupNotice,
      tone: PdlBannerTone.warn,
      message: <String>[
        for (final ({int index, String time}) g in groups.early)
          'rides.editor.earlyGroup.leaves'.tr(
            namedArgs: <String, String>{
              'name': names[g.index],
              'time': _time(g.time),
              'rideTime': _time(groups.rideTime),
            },
          ),
        for (final ({int index, String time}) g in groups.nextDay)
          'rides.editor.earlyGroup.nextDay'.tr(
            namedArgs: <String, String>{
              'name': names[g.index],
              'time': _time(g.time),
            },
          ),
        if (proposed != null && groups.following.isNotEmpty)
          'rides.editor.earlyGroup.following'.tr(
            namedArgs: <String, String>{
              'names': groups.following.map((int i) => names[i]).join(', '),
            },
          ),
      ].join('\n'),
      action: proposed == null
          ? null
          : PdlButton(
              key: keys.rideEditor.earlyGroupMove,
              label: 'rides.editor.earlyGroup.move'.tr(
                namedArgs: <String, String>{'time': _time(proposed)},
              ),
              variant: PdlButtonVariant.outline,
              size: PdlButtonSize.sm,
              enabled: onMove != null,
              onPressed: () => onMove?.call(proposed),
            ),
    );
  }
}
