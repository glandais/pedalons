import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

/// La bulle de valeur d'un curseur se lit dans les deux thèmes : elle était
/// blanche sur fond blanc en sombre.
void main() {
  for (final Brightness brightness in Brightness.values) {
    testWidgets('bulle de valeur lisible — ${brightness.name}', (
      WidgetTester tester,
    ) async {
      late SliderThemeData theme;
      await tester.pumpWidget(
        MaterialApp(
          theme: PedalonsTheme.build(brightness),
          home: Builder(
            builder: (BuildContext context) {
              theme = pdlSliderTheme(context);
              return const SizedBox.shrink();
            },
          ),
        ),
      );

      final double a = theme.valueIndicatorColor!.computeLuminance();
      final double b = theme.valueIndicatorTextStyle!.color!.computeLuminance();
      final double contrast = a > b
          ? (a + 0.05) / (b + 0.05)
          : (b + 0.05) / (a + 0.05);
      expect(contrast, greaterThan(4.5));
    });
  }
}
