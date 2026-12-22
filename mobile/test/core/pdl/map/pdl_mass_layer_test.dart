import 'package:flutter_test/flutter_test.dart';
import 'package:maplibre/maplibre.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/map/pdl_mass_layer.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';

const String _template =
    'https://example.test/api/routes/tiles/{z}/{x}/{y}.mvt';

void main() {
  group('PdlMassTiles', () {
    test(
      'la source règle maxZoom — sans quoi la carte est vide au-delà de 2',
      () {
        final VectorSource source = PdlMassTiles.source(
          id: 'mass',
          tileUrlTemplate: _template,
        );

        expect(source.maxZoom, 14);
        expect(source.minZoom, 0);
        expect((source as VectorSourceTiles).tiles, hasLength(1));
      },
    );

    /// MapLibre substitue les gabarits lui-même : les encoder produirait des
    /// 404 silencieux.
    test('le gabarit de tuile passe verbatim', () {
      final VectorSource source = PdlMassTiles.source(
        id: 'mass',
        tileUrlTemplate: _template,
      );

      expect((source as VectorSourceTiles).tiles.first, _template);
    });

    test('sourceLayer se précise sur la couche, pas sur la source', () {
      final LineStyleLayer layer = PdlMassTiles.layer(
        id: 'mass-line',
        sourceId: 'mass',
        color: const Color(0xFF228BE6),
      );

      expect(layer.sourceLayerId, PdlMassTiles.sourceLayerId);
      expect(layer.sourceId, 'mass');
      expect(layer.color, const Expression.literal(Color(0xFF228BE6)));
    });

    test('le liseré a la largeur du trait plus massCasing de chaque côté', () {
      final LineStyleLayer layer = PdlMassTiles.casingLayer(
        id: 'mass-casing',
        sourceId: 'mass',
        color: const Color(0xFFFFFFFF),
      );
      final LineStyleLayer line = PdlMassTiles.layer(
        id: 'mass-line',
        sourceId: 'mass',
        color: const Color(0xFF228BE6),
      );

      expect(layer.sourceLayerId, PdlMassTiles.sourceLayerId);
      expect(layer.width, isNot(line.width));
      expect(line.opacity, const Expression<num>.literal(1));
      expect(layer.opacity, const Expression<num>.literal(1));
    });

    /// Le nom de la couche est celui que `ST_AsMVT` donne côté backend : le
    /// changer d'un côté sans l'autre produit une carte vide, sans erreur.
    test('la couche de tuile s\'appelle routes', () {
      expect(PdlMassTiles.sourceLayerId, 'routes');
    });
  });

  // Les expressions telles que MapLibre les lit (docs/LEDGER_*.md API-216).
  group('PdlMassTiles — chaleur', () {
    final LineStyleLayer line = PdlMassTiles.heatLayer(
      id: 'mass',
      sourceId: 'src',
      palette: MapPalette.dark,
    );
    final LineStyleLayer casing = PdlMassTiles.heatCasingLayer(
      id: 'mass-casing',
      sourceId: 'src',
      palette: MapPalette.dark,
    );
    const List<Object> rides = <Object>['get', 'rides'];

    /// zoom → (nombre de sorties → largeur).
    Map<num, Map<num, num>> widths(LineStyleLayer layer) {
      final List<Object?> json = layer.width.toJson()! as List<Object?>;
      expect(json.take(3), <Object>[
        'interpolate',
        <Object>['linear'],
        <Object>['zoom'],
      ]);
      return <num, Map<num, num>>{
        for (int z = 3; z < json.length; z += 2)
          json[z]! as num: () {
            final List<Object?> at = json[z + 1]! as List<Object?>;
            expect(at[2], rides);
            return <num, num>{
              for (int i = 3; i < at.length; i += 2)
                at[i]! as num: at[i + 1]! as num,
            };
          }(),
      };
    }

    test('lit la couche `heat`, les plus roulés au-dessus, opaque', () {
      for (final LineStyleLayer layer in <LineStyleLayer>[line, casing]) {
        expect(layer.sourceLayerId, 'heat');
        expect(layer.sortKey!.toJson(), rides);
        expect(layer.opacity, const Expression<num>.literal(1));
      }
      expect(casing.color, Expression.literal(MapPalette.dark.casing));
    });

    test('la couleur suit la rampe du ton', () {
      final List<Object?> json = line.color.toJson()! as List<Object?>;
      expect(json[0], 'interpolate');
      expect(json[2], rides);
      expect(
        <Object?>[for (int i = 3; i < json.length; i += 2) json[i]],
        <int>[for (final (int r, _) in MapPalette.dark.heatStops) r],
      );
      expect(json[4], isNot(json.last));
    });

    test('la largeur : un pas égal par palier, du contrat', () {
      final Map<num, Map<num, num>> w = widths(line);
      expect(w.keys, <double>[for (final s in MapStroke.heatStops) s.$1]);
      for (final (double z, double min, double max) in MapStroke.heatStops) {
        expect(w[z]!.keys, <int>[1, 2, 5, 10, 20]);
        expect(w[z]![1], min);
        expect(w[z]![5], closeTo((min + max) / 2, 1e-9));
        expect(w[z]![20], max);
      }
    });

    test('le liseré déborde de heatCasing de chaque côté', () {
      final Map<num, Map<num, num>> inner = widths(line);
      widths(casing).forEach((num zoom, Map<num, num> at) {
        at.forEach((num r, num width) {
          expect(
            width - inner[zoom]![r]!,
            closeTo(2 * MapStroke.heatCasing, 1e-9),
          );
        });
      });
    });
  });
}
