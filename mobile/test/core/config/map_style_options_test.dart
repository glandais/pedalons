import 'package:flutter_test/flutter_test.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/models/hillshade_mode.dart';
import 'package:pedalons/api/generated/models/map_contours_dto.dart';
import 'package:pedalons/api/generated/models/map_style_dto.dart';
import 'package:pedalons/api/generated/models/map_terrain_dto.dart';
import 'package:pedalons/api/generated/models/unit_system.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/config/map_style_options.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_contour_colors.dart';
import 'package:pedalons/core/theme/pdl_colors.dart';
import 'package:pedalons/core/pdl/pdl.dart';

void main() {
  group('mapStyleGroupLabel', () {
    test('un groupe inconnu est rendu tel quel', () {
      // `group` est libre dans le contrat : le serveur peut en servir un que
      // cette version du client ne connaît pas. Le traduire afficherait sa clé
      // (`map.styleGroup.hillshade`), l'ignorer rangerait le fond sous la
      // section précédente — les deux mentent sur ce que le serveur a classé.
      expect(mapStyleGroupLabel('hillshade'), 'hillshade');
    });
  });

  group('mapStyleOptions', () {
    test('une ligne par fond servi, variante sombre ou non', () {
      const List<MapStyleDto> styles = <MapStyleDto>[
        MapStyleDto(
          hillshade: 'FULL',
          id: 'cycling-road',
          label: 'Route',
          group: 'ign',
          url: 'https://tiles.example/road.json',
          darkVariant: 'https://tiles.example/road-dark.json',
        ),
        MapStyleDto(
          hillshade: 'FULL',
          id: 'scan',
          label: 'Scan',
          group: 'ign',
          url: 'https://tiles.example/scan.json',
        ),
      ];
      expect(
        mapStyleOptions(styles).map((PdlMapStyleOption o) => o.id),
        <String>['cycling-road', 'scan'],
      );
    });
  });

  group('lightMapSwitch', () {
    List<PdlMapHeroSwitch> switches(Brightness brightness, bool hasDark) =>
        lightMapSwitch(
          brightness: brightness,
          hasDarkVariant: hasDark,
          value: true,
          onChanged: (_) {},
        );

    test('offert en thème sombre, sur un fond qui a une variante sombre', () {
      final PdlMapHeroSwitch option = switches(Brightness.dark, true).single;
      expect(option.id, 'lightMap');
      expect(option.value, isTrue);
    });

    test('absent là où il ne changerait rien', () {
      expect(switches(Brightness.light, true), isEmpty);
      expect(switches(Brightness.dark, false), isEmpty);
    });
  });

  group('mapScaleFor', () {
    String? label(UnitSystem units, double metersPerPixel) => Intl.withLocale(
      'fr',
      () => mapScaleFor(units).pick(metersPerPixel, 100)?.label,
    );

    test('métrique : mètres puis kilomètres', () {
      expect(label(UnitSystem.metric, 1), '100\u00a0m');
      expect(label(UnitSystem.metric, 10), '1\u00a0km');
      expect(label(UnitSystem.metric, 30), '2\u00a0km');
    });

    test('impérial : pieds puis milles, jamais de kilomètre', () {
      // 100 px à 1 m/px : 328 ft, donc le palier de 200 ft
      expect(label(UnitSystem.imperial, 1), '200\u00a0ft');
      // 100 px à 20 m/px : 2 000 m, soit 1,24 mi
      expect(label(UnitSystem.imperial, 20), '1\u00a0mi');
    });

    test('Royaume-Uni : pieds puis milles, comme l’impérial', () {
      expect(label(UnitSystem.uk, 1), '200\u00a0ft');
      expect(label(UnitSystem.uk, 20), '1\u00a0mi');
    });

    test('la barre ne dépasse jamais la largeur demandée', () {
      for (final UnitSystem units in <UnitSystem>[
        UnitSystem.metric,
        UnitSystem.imperial,
        UnitSystem.uk,
      ]) {
        for (final double mpp in <double>[0.5, 3, 47, 800, 12000]) {
          final PdlMapScaleStep step = mapScaleFor(units).pick(mpp, 100)!;
          expect(step.meters / mpp, lessThanOrEqualTo(100));
        }
      }
    });

    test('sans résolution exploitable, pas de barre', () {
      expect(mapScaleFor(UnitSystem.metric).pick(0, 100), isNull);
      expect(mapScaleFor(UnitSystem.metric).pick(double.nan, 100), isNull);
    });
  });

  group('contoursFor (MOB-252)', () {
    const MapContoursDto served = MapContoursDto(
      tileUrl: 'https://tiles.example/{z}/{x}/{y}',
      minZoom: 4,
      maxZoom: 13,
      attribution: 'crédit',
    );
    PdlContours build(MapTone tone, UnitSystem units) =>
        contoursFor(contours: served, tone: tone, units: units);

    test('la source servie passe telle quelle', () {
      final PdlContours c = build(MapTone.light, UnitSystem.metric);
      expect(c.tileUrl, served.tileUrl);
      expect((c.minZoom, c.maxZoom), (4, 13));
      expect(c.attribution, 'crédit');
    });

    test('la teinte suit le ton du fond', () {
      expect(
        build(MapTone.light, UnitSystem.metric).lineColor,
        MapContourColors.light.line,
      );
      expect(
        build(MapTone.dark, UnitSystem.metric).lineColor,
        MapContourColors.dark.line,
      );
    });

    test("l'altitude suit l'unité du lecteur", () {
      final PdlContours metric = build(MapTone.light, UnitSystem.metric);
      final PdlContours imperial = build(MapTone.light, UnitSystem.imperial);
      expect((metric.unitSymbol, metric.metersPerUnit), ('m', 1));
      expect((imperial.unitSymbol, imperial.metersPerUnit), ('ft', 0.3048));
    });
  });

  group('hillshadeFor (BRAND-12)', () {
    const MapTerrainDto terrain = MapTerrainDto(
      url: 'https://dem.test/t.json',
      maxZoom: 12,
    );
    final PdlColors colors = PdlColors.light;

    ResolvedMapStyle resolved(String mode, {String? below}) => ResolvedMapStyle(
      style: MapStyleDto(
        hillshade: mode,
        id: 'x',
        label: 'x',
        group: 'x',
        url: 'u',
        hillshadeBelow: below,
      ),
      url: 'u',
      selectedId: 'x',
    );

    PdlHillshade? shade(ResolvedMapStyle? style, {bool enabled = true}) =>
        hillshadeFor(
          terrain: terrain,
          enabled: enabled,
          encoding: PdlDemEncoding.terrarium,
          style: style,
          colors: colors,
        );

    test('FULL : la lumière du jeton, ancre reportée', () {
      final PdlHillshade h = shade(resolved('FULL', below: 'slot'))!;
      expect(h.highlightColor, colors.mapHillshadeHighlight);
      expect(h.shadowColor, colors.mapHillshadeShadow);
      expect(h.belowLayerId, 'slot');
      expect(h.exaggeration, 0.4);
    });

    test('SHADOW : même ombre, lumière transparente', () {
      final PdlHillshade h = shade(resolved('SHADOW'))!;
      expect(h.shadowColor, colors.mapHillshadeShadow);
      expect(h.highlightColor.a, 0);
      expect(h.exaggeration, 0.4);
    });

    test('NONE, interrupteur éteint : rien', () {
      expect(shade(resolved('NONE')), isNull);
      expect(shade(resolved('FULL'), enabled: false), isNull);
    });

    test('sans fond résolu : FULL sans ancre', () {
      final PdlHillshade h = shade(null)!;
      expect(h.highlightColor, colors.mapHillshadeHighlight);
      expect(h.belowLayerId, isNull);
    });

    test('hillshadeHint', () {
      expect(hillshadeHint(HillshadeMode.none), isNotNull);
      expect(hillshadeHint(HillshadeMode.full), isNull);
      expect(hillshadeHint(null), isNull);
    });
  });
}
