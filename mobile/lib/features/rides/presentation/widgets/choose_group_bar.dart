import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../keys.dart';

/// « Choisir un groupe », collé en bas de la vue « Tous » d'une sortie à
/// plusieurs groupes (ledger `MOB-309`, pendant de `WEB-407`).
///
/// Les cartes à l'écran ([cardsShown]), il s'efface **en gardant sa place** :
/// la page ne change pas de hauteur sous le doigt. Effacé, il ne se touche pas
/// et les lecteurs d'écran ne le lisent pas.
class ChooseGroupBar extends StatelessWidget {
  const ChooseGroupBar({
    super.key,
    required this.cardsShown,
    required this.onPressed,
  });

  final ValueListenable<bool> cardsShown;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<bool>(
    valueListenable: cardsShown,
    builder: (BuildContext context, bool shown, Widget? child) => Visibility(
      visible: !shown,
      maintainState: true,
      maintainAnimation: true,
      maintainSize: true,
      child: child!,
    ),
    child: PdlActionBar(
      children: <Widget>[
        PdlButton(
          key: keys.ride.chooseGroup,
          label: 'rides.chooseGroup'.tr(),
          icon: PdlIcons.chevronDown,
          fullWidth: true,
          wrapLabel: true,
          onPressed: onPressed,
        ),
      ],
    ),
  );
}
