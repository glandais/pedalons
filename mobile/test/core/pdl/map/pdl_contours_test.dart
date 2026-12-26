import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/map/pdl_contours.dart';

PdlContours _contours({
  String tileUrl = 'https://tiles.test/{z}/{x}/{y}',
  Color lineColor = const Color(0xFF111111),
  String unitSymbol = 'm',
  double metersPerUnit = 1,
}) => PdlContours(
  tileUrl: tileUrl,
  minZoom: 4,
  maxZoom: 13,
  attribution: 'crédit',
  lineColor: lineColor,
  textColor: const Color(0xFF222222),
  haloColor: const Color(0xFF333333),
  unitSymbol: unitSymbol,
  metersPerUnit: metersPerUnit,
);

Map<String, Object?> _label(PdlContours contours) => PdlContourTiles.labelLayer(
  id: 'l',
  sourceId: 's',
  contours: contours,
  font: const <String>['Noto Sans Regular'],
).toJson();

void main() {
  test('la comparaison est de valeur', () {
    expect(_contours(), _contours());
    expect(_contours().hashCode, _contours().hashCode);
    expect(_contours(), isNot(_contours(tileUrl: 'autre')));
    expect(_contours(), isNot(_contours(lineColor: const Color(0xFF999999))));
    expect(_contours(), isNot(_contours(unitSymbol: 'ft')));
  });

  test('la source garde le gabarit, les zooms et le crédit servis', () {
    final Map<String, Object?> json = PdlContourTiles.source(
      's',
      _contours(),
    ).toJson();
    expect(json['tiles'], <String>['https://tiles.test/{z}/{x}/{y}']);
    expect(json['minzoom'], 4);
    expect(json['maxzoom'], 13);
    expect(json['attribution'], 'crédit');
  });

  test('les maîtresses sont plus épaisses, et seules étiquetées', () {
    const List<Object> major = <Object>[
      '>',
      <Object>['get', 'level'],
      0,
    ];
    final Map<String, Object?> line = PdlContourTiles.lineLayer(
      id: 'l',
      sourceId: 's',
      contours: _contours(),
    ).toJson();
    expect(line['source-layer'], 'contours');
    expect((line['paint']! as Map<Object?, Object?>)['line-width'], <Object>[
      'case',
      major,
      1.1,
      0.5,
    ]);
    expect(_label(_contours())['filter'], major);
  });

  test("l'altitude s'écrit dans l'unité du lecteur", () {
    final Map<Object?, Object?> layout =
        _label(_contours(unitSymbol: 'ft', metersPerUnit: 0.3048))['layout']!
            as Map<Object?, Object?>;
    expect(layout['text-field'], <Object>[
      'concat',
      <Object>[
        'to-string',
        <Object>[
          'round',
          <Object>[
            '/',
            <Object>['get', 'ele'],
            0.3048,
          ],
        ],
      ],
      ' ft',
    ]);
    expect(layout['symbol-placement'], 'line');
    // 45° par défaut : presque aucune altitude en montagne.
    expect(layout['text-max-angle'], 90);
  });
}
