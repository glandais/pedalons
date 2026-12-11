import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/pdl/pdl.dart';

/// La marge du cadrage (ledger `MOB-230`) : le tracé s'ouvre au-dessus de ce
/// qui occupe le bas de la carte.
void main() {
  const EdgeInsets asked = EdgeInsets.all(50);
  const Size view = Size(390, 780);

  test('la place du bas s\'ajoute en bas, et là seulement', () {
    expect(
      pdlFitPadding(asked, view, bottomInset: 140),
      const EdgeInsets.fromLTRB(50, 50, 50, 190),
    );
  });

  test('rien en bas, ou pas encore de taille : la marge demandée', () {
    expect(pdlFitPadding(asked, view), asked);
    expect(
      pdlFitPadding(asked, null, bottomInset: 140),
      const EdgeInsets.fromLTRB(50, 50, 50, 190),
    );
  });

  test('plafonnée à 80 % de l\'axe, son asymétrie gardée', () {
    // 50 + 350 sur 300 px de haut : ramené à 240, dans le rapport 1 à 7.
    final EdgeInsets p = pdlFitPadding(
      asked,
      const Size(800, 300),
      bottomInset: 300,
    );
    expect(p.vertical, closeTo(240, 1e-9));
    expect(p.top, closeTo(30, 1e-9));
    expect(p.bottom, closeTo(210, 1e-9));
    expect(p.horizontal, 100);
  });

  test('un parcours très vertical a son sud au-dessus du tiroir, de l\'échelle '
      'et du crédit', () {
    const PdlMapBox box = PdlMapBox(
      minLon: 5.0,
      minLat: 44.0,
      maxLon: 5.05,
      maxLat: 46.0,
    );
    const double drawer = 140;
    double southY(double inset) {
      final PdlMapCamera camera = pdlCameraForBox(
        box,
        size: view,
        padding: pdlFitPadding(asked, view, bottomInset: inset),
      )!;
      final double scale = 512 * math.pow(2, camera.zoom).toDouble();
      return view.height / 2 +
          (pdlMercatorY(box.minLat) - pdlMercatorY(camera.lat)) * scale;
    }

    const double rowHeight =
        PdlMapBottomInset.creditExtent + 2 * PdlMapBottomInset.rowPadding;
    final double limit = view.height - drawer - rowHeight;
    // Le défaut : sans compter le tiroir, le sud tombait dessous.
    expect(southY(0), greaterThan(view.height - drawer));
    expect(southY(drawer), lessThan(limit));
  });

  testWidgets('le cadrage lit la place du bas sans s\'y abonner', (
    WidgetTester tester,
  ) async {
    int builds = 0;
    double? read;
    final Widget probe = Builder(
      builder: (BuildContext context) {
        builds++;
        read = PdlMapBottomInset.read(context);
        return const SizedBox();
      },
    );
    await tester.pumpWidget(probe);
    expect(read, 0, reason: 'hors d\'un hero');

    builds = 0;
    await tester.pumpWidget(PdlMapBottomInset(value: 140, child: probe));
    expect(read, 140);
    await tester.pumpWidget(PdlMapBottomInset(value: 300, child: probe));
    expect(builds, 1);
  });
}
