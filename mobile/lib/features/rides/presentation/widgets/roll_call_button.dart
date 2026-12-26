import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../keys.dart';
import '../pages/roll_call_page.dart';

/// « Pointer les personnes » (ledger `API-348`). Le serveur seul dit qui peut
/// (`RideGroupDto.rollCall`) ; l'app n'interprète aucun rôle.
class RideRollCallButton extends StatelessWidget {
  const RideRollCallButton({
    super.key,
    required this.ride,
    required this.group,
    this.now,
  });

  final RideDto ride;
  final RideGroupDto group;

  /// Un instant, pour les tests ; maintenant sinon.
  final DateTime? now;

  static bool shows(RideGroupDto group, DateTime now) {
    final RollCallWindowDto? window = group.rollCall;
    if (window == null) return false;
    final DateTime? opens = DateTime.tryParse(window.opensAt);
    final DateTime? closes = DateTime.tryParse(window.closesAt);
    return opens != null &&
        closes != null &&
        !now.isBefore(opens) &&
        now.isBefore(closes);
  }

  @override
  Widget build(BuildContext context) {
    if (!shows(group, now ?? DateTime.now())) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        PdlSpacing.chipGap,
        PdlSpacing.section,
        0,
      ),
      child: PdlButton(
        key: keys.rollCall.open,
        label: 'rides.rollCall.open'.tr(),
        variant: PdlButtonVariant.outline,
        fullWidth: true,
        onPressed: () =>
            openRollCall(context, ride: ride, groupId: group.id, now: now),
      ),
    );
  }
}
