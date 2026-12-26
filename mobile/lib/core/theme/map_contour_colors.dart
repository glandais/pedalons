import 'package:material_ui/material_ui.dart';

import 'map_colors.generated.dart' show MapTone;

/// Les teintes des courbes de niveau, les mêmes que le site
/// (`frontend/src/components/map/contourLayer.ts`, `contourColors`).
///
/// Brun sur un fond clair, comme sur une carte papier ; pâle sur un satellite
/// ou une variante sombre, où le brun disparaîtrait. Elles suivent donc le
/// **ton du fond**, jamais le thème : c'est pourquoi elles ne sont pas dans
/// `PdlColors`.
@immutable
class MapContourColors {
  const MapContourColors({
    required this.line,
    required this.text,
    required this.halo,
  });

  final Color line;
  final Color text;
  final Color halo;

  static const MapContourColors light = MapContourColors(
    line: Color(0x998C5F32),
    text: Color(0xFF785028),
    halo: Color(0xCCFFFFFF),
  );

  static const MapContourColors dark = MapContourColors(
    line: Color(0x8CF0E1C8),
    text: Color(0xFFF0E1C8),
    halo: Color(0x99000000),
  );

  static MapContourColors of(MapTone tone) => switch (tone) {
    MapTone.light => light,
    MapTone.dark => dark,
  };
}
