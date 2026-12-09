import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/routes/presentation/widgets/route_cursor_controller.dart';

/// Le réticule carte/profil suit le tracé, pas seulement le slug (ledger
/// `MOB-238`) : la signature change avec un nouveau GPX, pas avec une
/// relecture du même tracé.
void main() {
  List<List<List<double>>> lines(List<List<double>> points) =>
      <List<List<double>>>[points];

  final List<List<double>> a = <List<double>>[
    <double>[2.0, 48.0, 100, 0],
    <double>[2.1, 48.1, 120, 1500],
  ];

  test('le même tracé relu (autres instances) garde sa signature', () {
    final List<List<double>> copy = <List<double>>[
      for (final List<double> p in a) <double>[...p],
    ];
    expect(routeLinesSignature(lines(copy)), routeLinesSignature(lines(a)));
  });

  test('un tracé remplacé change de signature', () {
    final List<List<double>> other = <List<double>>[
      <double>[2.0, 48.0, 100, 0],
      <double>[2.05, 48.05, 110, 800],
      <double>[2.3, 48.2, 140, 4200],
    ];
    expect(
      routeLinesSignature(lines(other)),
      isNot(routeLinesSignature(lines(a))),
    );
  });

  test('une trace de plus change de signature', () {
    expect(
      routeLinesSignature(<List<List<double>>>[a, a]),
      isNot(routeLinesSignature(lines(a))),
    );
  });

  test('le réticule indexe le nouveau tracé', () {
    final RouteCursorController before = RouteCursorController(lines: lines(a));
    final RouteCursorController after = RouteCursorController(
      lines: lines(<List<double>>[
        <double>[2.0, 48.0, 100, 0],
        <double>[2.3, 48.2, 140, 30000],
      ]),
    );
    expect(after.totalDistance, isNot(before.totalDistance));
    before.dispose();
    after.dispose();
  });
}
