import 'package:material_ui/material_ui.dart';

import '../theme/pdl_colors.dart';

/// Le [SliderTheme] des curseurs de la charte : rail de 4 px, poignées de
/// 20 px, bulle de valeur pendant le glissement.
///
/// La bulle nomme son fond **et** son texte : sans `valueIndicatorTextStyle`,
/// Material écrit en `onPrimary`, blanc sur le fond quasi blanc du thème
/// sombre.
SliderThemeData pdlSliderTheme(BuildContext context) {
  final PdlColors c = context.pdl;
  return SliderThemeData(
    trackHeight: 4,
    activeTrackColor: c.primary,
    inactiveTrackColor: c.neutralSoft,
    thumbColor: c.primary,
    overlayColor: c.primary.withValues(alpha: 0.12),
    thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 10),
    rangeThumbShape: const RoundRangeSliderThumbShape(enabledThumbRadius: 10),
    rangeTrackShape: const RoundedRectRangeSliderTrackShape(),
    showValueIndicator: ShowValueIndicator.onDrag,
    valueIndicatorColor: c.neutralOnSoft,
    valueIndicatorTextStyle: Theme.of(context).textTheme.labelMedium!
        .copyWith(color: c.neutralSoft),
  );
}
