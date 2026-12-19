import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/theme/enum_colors.dart';
import 'package:pedalons/core/theme/pdl_colors.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_weather_widgets.dart';

/// Le gris d'une marque sans texte (ledger `MOB-175`) : la pastille
/// « Travers » de l'exposition au vent, sa flèche, son tronçon de barre, et le
/// point d'un tag sans couleur. En sombre, `neutral` (`#343a40`) ne se
/// distinguait pas de la carte (1,3:1).
void main() {
  // Rapport de contraste WCAG entre deux couleurs opaques.
  double contrast(Color a, Color b) {
    final double la = a.computeLuminance();
    final double lb = b.computeLuminance();
    final double hi = la > lb ? la : lb;
    final double lo = la > lb ? lb : la;
    return (hi + 0.05) / (lo + 0.05);
  }

  for (final (String name, PdlColors c) in <(String, PdlColors)>[
    ('clair', PdlColors.light),
    ('sombre', PdlColors.dark),
  ]) {
    group('thème $name', () {
      test('la marque grise tient 3:1 sur la surface et sur la carte', () {
        for (final Color background in <Color>[c.surface, c.surfaceAlt]) {
          expect(
            contrast(c.neutralMark, background),
            greaterThanOrEqualTo(3),
            reason: '$background',
          );
        }
      });

      test('le vent de travers et le tag sans couleur la prennent', () {
        expect(relativeWindColor(c, RelativeWind.cross), c.neutralMark);
        expect(relativeWindColor(c, null), c.neutralMark);
        expect(tagFamily('GRAY').soft(c).fill, c.neutralMark);
      });
    });
  }
}
