import 'package:flutter/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pdl_tokens.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/rides/domain/ride_weather_map.dart';

/// Le marqueur générique de `PdlMap` (ledger `MOB-92`) : égalité de valeur
/// sans le widget, cible de 44 px, bouton pour le lecteur d'écran.
void main() {
  PdlMapMarker marker({
    String id = 'a',
    double lon = 5,
    double lat = 45,
    String label = 'Départ, 21:30',
    Widget child = const SizedBox(),
    Alignment alignment = Alignment.bottomCenter,
    Size size = const Size(96, 32),
  }) => PdlMapMarker(
    id: id,
    lon: lon,
    lat: lat,
    size: size,
    alignment: alignment,
    semanticLabel: label,
    child: child,
  );

  test('égalité de valeur : le widget n\'y entre pas', () {
    // Deux widgets distincts (pas `const`) : leur égalité est leur identité.
    expect(marker(child: Container()), marker(child: Container()));
    expect(
      marker(child: Container()).hashCode,
      marker(child: Container()).hashCode,
    );
    expect(marker(), isNot(marker(id: 'b')));
    expect(marker(), isNot(marker(lon: 5.1)));
    expect(marker(), isNot(marker(lat: 45.1)));
    expect(marker(), isNot(marker(label: 'Départ, 21:45')));
    expect(marker(), isNot(marker(alignment: Alignment.center)));
    expect(marker(), isNot(marker(size: const Size(32, 32))));
  });

  test('la cible ne descend pas sous 44 px', () {
    expect(marker().targetSize, const Size(96, PdlMetrics.tapTarget));
    expect(
      marker(size: const Size(20, 20)).targetSize,
      const Size(PdlMetrics.tapTarget, PdlMetrics.tapTarget),
    );
  });

  testWidgets('le toucher, la cible de 44 px, le visuel accroché en bas', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    int taps = 0;
    await tester.pumpWidget(
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: Scaffold(
          body: Center(
            child: PdlMapMarkerTarget(
              marker: marker(
                child: const ColoredBox(color: Colors.transparent),
              ),
              onTap: () => taps++,
            ),
          ),
        ),
      ),
    );

    final Rect box = tester.getRect(find.byType(PdlMapMarkerTarget));
    expect(box.height, PdlMetrics.tapTarget);
    // Au-dessus du visuel (32 px accrochés en bas des 44), dans la cible.
    await tester.tapAt(Offset(box.center.dx, box.top + 3));
    expect(taps, 1);
    final Rect visual = tester.getRect(find.byType(ColoredBox).last);
    expect(visual.bottom, box.bottom);
    expect(visual.height, 32);

    final SemanticsNode node = tester.getSemantics(
      find.byType(PdlMapMarkerTarget),
    );
    expect(node.label, 'Départ, 21:30');
    expect(node.getSemanticsData().flagsCollection.isButton, isTrue);
    semantics.dispose();
  });

  testWidgets('PdlMapBearing : le cap de la carte, 0 hors d\'une carte', (
    WidgetTester tester,
  ) async {
    final List<double> seen = <double>[];
    Widget probe() => Builder(
      builder: (BuildContext context) {
        seen.add(PdlMapBearing.of(context));
        return const SizedBox();
      },
    );

    await tester.pumpWidget(probe());
    await tester.pumpWidget(PdlMapBearing(bearing: 42, child: probe()));
    await tester.pumpWidget(PdlMapBearing(bearing: 90, child: probe()));
    expect(seen, <double>[0, 42, 90]);
  });

  group('layoutMarkerBoxes (MOB-117)', () {
    Rect pastille(double y) => Rect.fromLTWH(52, y - 32, 96, 32);
    List<int?> ranks(int count) => checkpointRanks(<String>[
      'START',
      for (int i = 0; i < count - 2; i++) 'EN_ROUTE',
      'FINISH',
    ]);
    List<Rect> leg(int count, double gap) => <Rect>[
      for (int i = 0; i < count; i++) pastille(i * gap),
    ];

    test(
      'garde toujours le départ et l\'arrivée, écartés, même superposés',
      () {
        final List<Offset?> layout = layoutMarkerBoxes(leg(9, 0), ranks(9));
        expect(layout.first, Offset.zero);
        expect(layout.last, const Offset(100, 0));
        expect(layout.sublist(1, 8), everyElement(isNull));
      },
    );

    test('sans rang, rien ne change : tout reste, comme spreadMarkerBoxes', () {
      final List<Rect> boxes = leg(5, 10);
      expect(
        layoutMarkerBoxes(boxes, List<int?>.filled(5, null)),
        spreadMarkerBoxes(boxes),
      );
    });

    test('en zoomant, des pastilles s\'ajoutent sans en remplacer', () {
      Set<int> shownAt(double gap) {
        final List<Offset?> layout = layoutMarkerBoxes(leg(17, gap), ranks(17));
        return <int>{
          for (int i = 0; i < layout.length; i++)
            if (layout[i] != null) i,
        };
      }

      final List<Set<int>> sets = <double>[5, 12, 30, 80].map(shownAt).toList();
      expect(sets.map((Set<int> s) => s.length), <int>[2, 5, 9, 17]);
      for (int i = 1; i < sets.length; i++) {
        expect(sets[i].containsAll(sets[i - 1]), isTrue);
      }
    });

    test('un point en route gardé ne bouge jamais', () {
      final List<Offset?> layout = layoutMarkerBoxes(leg(17, 30), ranks(17));
      for (int i = 1; i < 16; i++) {
        expect(layout[i], anyOf(isNull, Offset.zero));
      }
    });
  });

  group('la place libre de la carte (MOB-201)', () {
    const Size view = Size(390, 600);
    const Size pastille = Size(96, 32);
    const Size drop = Size(32, 32);

    /// Au-dessus de son point, comme une pastille météo ; la goutte, dessous.
    Rect above(Offset at) =>
        Offset(at.dx - 48, at.dy - pastille.height) & pastille;
    Rect below(Offset at) => Offset(at.dx - 16, at.dy) & drop;

    /// Les boîtes posées, `null` pour une boîte masquée.
    List<Rect?> place(
      List<Offset> points, {
      List<Rect>? boxes,
      List<int?>? ranks,
      EdgeInsets insets = const EdgeInsets.all(4),
      List<Rect> obstacles = const <Rect>[],
      List<Rect> covers = const <Rect>[],
    }) {
      boxes ??= points.map(above).toList();
      final List<Offset?> shifts = layoutMarkerBoxes(
        boxes,
        ranks ?? List<int?>.filled(points.length, null),
        points: points,
        space: PdlMarkerSpace(
          view: view,
          insets: insets,
          obstacles: obstacles,
          covers: covers,
        ),
      );
      return <Rect?>[
        for (int i = 0; i < boxes.length; i++)
          if (shifts[i] case final Offset shift)
            boxes[i].shift(shift)
          else
            null,
      ];
    }

    void expectClear(List<Rect?> placed, List<Rect> obstacles) {
      final List<Rect> shown = placed.nonNulls.toList();
      for (int i = 0; i < shown.length; i++) {
        expect(shown[i].left, greaterThanOrEqualTo(4));
        expect(shown[i].top, greaterThanOrEqualTo(4));
        expect(shown[i].right, lessThanOrEqualTo(view.width - 4));
        expect(shown[i].bottom, lessThanOrEqualTo(view.height - 4));
        for (final Rect o in <Rect>[...obstacles, ...shown.skip(i + 1)]) {
          expect(shown[i].overlaps(o), isFalse, reason: '${shown[i]} / $o');
        }
      }
    }

    test('loin des bords et des commandes, rien ne bouge', () {
      const Offset at = Offset(200, 300);
      expect(
        place(
          <Offset>[at],
          obstacles: <Rect>[const Rect.fromLTWH(340, 400, 44, 150)],
        ),
        <Rect>[above(at)],
      );
    });

    test('chaque bord ramène la pastille, du minimum', () {
      expect(place(<Offset>[const Offset(20, 300)]).single!.left, 4);
      expect(place(<Offset>[const Offset(380, 300)]).single!.right, 386);
      expect(place(<Offset>[const Offset(200, 10)]).single!.top, 4);
      // Une pastille en route aussi, au lieu d'être coupée.
      expect(
        place(<Offset>[const Offset(20, 300)], ranks: <int?>[0]).single!.left,
        4,
      );
    });

    test('le départ et l\'arrivée d\'une boucle : entiers à chaque bord, le '
        'départ à gauche', () {
      for (final double x in <double>[10, 60, 200, 330, 380]) {
        final Offset at = Offset(x, 300);
        final List<Rect?> placed = place(<Offset>[at, at]);
        expectClear(placed, const <Rect>[]);
        expect(placed[0]!.right, lessThan(placed[1]!.left), reason: 'x = $x');
        expect(placed[0]!.top, placed[1]!.top);
      }
    });

    test('ni sous les boutons, ni sous ⓘ, ni sous l\'échelle, ni sur le point '
        'de départ, où que soit la boucle', () {
      const List<Rect> controls = <Rect>[
        Rect.fromLTWH(334, 400, 44, 150), // la colonne
        Rect.fromLTWH(354, 564, 28, 28), // ⓘ
        Rect.fromLTWH(8, 564, 100, 28), // l'échelle
        Rect.fromLTWH(12, 12, 44, 44), // « Fermer »
        Rect.fromLTWH(100, 12, 190, 32), // la pilule
      ];
      for (double x = 2; x < view.width; x += 12) {
        for (double y = 2; y < view.height; y += 12) {
          final Offset at = Offset(x, y);
          final List<Rect> obstacles = <Rect>[
            ...controls,
            Rect.fromCircle(center: at, radius: 10),
          ];
          final List<Rect?> placed = place(
            <Offset>[at, at, at],
            boxes: <Rect>[above(at), above(at), below(at)],
            obstacles: obstacles,
            // Un point contre le bord élargit la place jusqu'à lui.
            insets: const EdgeInsets.all(4),
          );
          final bool edge =
              x < 4 || y < 4 || x > view.width - 4 || y > view.height - 4;
          if (!edge) expectClear(placed, obstacles);
          expect(placed, isNot(contains(null)));
        }
      }
    });

    test('un point hors de la vue emporte sa pastille', () {
      const Offset out = Offset(-10, 300);
      expect(place(<Offset>[out]), <Rect>[above(out)]);
    });

    test('un point sous le tiroir du bas garde sa pastille avec lui', () {
      const EdgeInsets drawer = EdgeInsets.fromLTRB(4, 4, 4, 154);
      const Offset at = Offset(200, 550);
      expect(place(<Offset>[at], insets: drawer), <Rect>[above(at)]);
    });

    // Ledger `MOB-230` : la légende ouverte, les crédits dépliés.
    group('sous un panneau ouvert', () {
      const Rect panel = Rect.fromLTWH(60, 300, 264, 200);

      test('un point visible dégage sa pastille', () {
        // Le point est 10 px sous le panneau, la pastille dedans.
        const Offset at = Offset(200, 510);
        expect(above(at).overlaps(panel), isTrue);
        final Rect placed = place(<Offset>[at], covers: <Rect>[panel]).single!;
        expect(placed, isNot(above(at)));
        expect(placed.overlaps(panel), isFalse);
      });

      test('un point couvert garde sa pastille avec lui', () {
        const Offset at = Offset(200, 400);
        expect(place(<Offset>[at], covers: <Rect>[panel]), <Rect>[above(at)]);
      });

      test('une commande, elle, écarte toujours', () {
        const Offset at = Offset(200, 400);
        final Rect placed = place(
          <Offset>[at],
          obstacles: <Rect>[panel],
        ).single!;
        expect(placed.overlaps(panel), isFalse);
      });
    });
  });

  group('spreadMarkerBoxes', () {
    // Une pastille 96 × 32 posée au-dessus de son point
    Rect pastille(double x, double y) => Rect.fromLTWH(x - 48, y - 32, 96, 32);

    test(
      'écarte le départ et l\'arrivée d\'une boucle, le départ à gauche',
      () {
        final List<Offset> shifts = spreadMarkerBoxes(<Rect>[
          pastille(100, 100),
          pastille(400, 300),
          pastille(100, 100),
        ]);
        expect(shifts, <Offset>[
          Offset.zero,
          Offset.zero,
          const Offset(100, 0),
        ]);
      },
    );

    test('écarte deux pastilles qui se rapprochent à l\'écran, du côté où '
        'elles sont et du minimum', () {
      // L'arrivée 20 px à gauche du départ et 10 px plus bas : elle reste à
      // gauche, à sa hauteur.
      final List<Offset> shifts = spreadMarkerBoxes(<Rect>[
        pastille(120, 100),
        pastille(100, 110),
      ]);
      expect(shifts, <Offset>[Offset.zero, const Offset(-80, 0)]);
    });

    test('répartit une longue chaîne nord-sud de part et d\'autre du tracé, '
        'sans l\'emporter hors de l\'écran', () {
      // Douze pastilles, chacune touchant la suivante : une rangée ferait
      // 1 196 px de large sur un téléphone de 428.
      final List<Rect> boxes = <Rect>[
        for (int i = 0; i < 12; i++) pastille(214, 100 + i * 25.0),
      ];
      final List<Offset> shifts = spreadMarkerBoxes(boxes);
      final List<Rect> moved = <Rect>[
        for (final (int i, Rect box) in boxes.indexed) box.shift(shifts[i]),
      ];
      for (int i = 0; i < moved.length; i++) {
        expect(shifts[i].dy, 0);
        expect(shifts[i].dx.abs(), lessThanOrEqualTo(100));
        for (int j = i + 1; j < moved.length; j++) {
          expect(moved[i].overlaps(moved[j]), isFalse, reason: '$i, $j');
        }
      }
    });

    test('ne pose rien sur une pastille seule', () {
      // La deuxième, repoussée à droite de la première, tomberait sur la
      // troisième, seule et qui ne doit pas bouger : elle passe à gauche.
      final List<Offset> shifts = spreadMarkerBoxes(<Rect>[
        pastille(100, 100),
        pastille(100, 110),
        pastille(200, 110 + 0.0),
      ]);
      expect(shifts[0], Offset.zero);
      expect(shifts[2], Offset.zero);
      expect(shifts[1], const Offset(-100, 0));
    });

    test('laisse en place la goutte posée sous la pastille, et les boîtes '
        'qui ne se touchent pas', () {
      final List<Offset> shifts = spreadMarkerBoxes(<Rect>[
        pastille(100, 100),
        const Rect.fromLTWH(84, 100, 32, 32), // la goutte, sous le point
        pastille(300, 100),
      ]);
      expect(shifts, everyElement(Offset.zero));
    });
  });
}
