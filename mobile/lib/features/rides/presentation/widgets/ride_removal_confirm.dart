import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../profile/presentation/widgets/confirm_sheet.dart';

/// La confirmation d'une suppression ou d'une dépublication de sortie, commune
/// à la fiche et à l'éditeur (docs/LEDGER_*.md NOTIF-32). Avec des
/// inscriptions ([registered], `rideRegisteredToWarn`), elle les compte et
/// propose d'annuler plutôt ([ConfirmChoice.alternative]) si [canCancel].
Future<ConfirmChoice> confirmRideRemoval(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  required int registered,
  required bool canCancel,
}) {
  final bool offer = registered > 0 && canCancel;
  return confirmDestructiveOr(
    context,
    title: title,
    message: <String>[
      message,
      if (registered > 0) 'rides.manage.registeredWarning'.plural(registered),
      if (offer) 'rides.manage.cancelInstead'.tr(),
    ].join('\n\n'),
    confirmLabel: confirmLabel,
    alternativeLabel: offer ? 'rides.manage.cancel'.tr() : null,
    cancelLabel: offer ? 'rides.manage.cancelKeep'.tr() : null,
  );
}
