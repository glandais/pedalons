import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/models/hillshade_mode.dart';
import 'package:pedalons/api/generated/models/map_style_dto.dart';
import 'package:pedalons/api/generated/models/map_style_labels_dto.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';

void main() {
  const MapStyleDto colorful = MapStyleDto(
    hillshade: 'FULL',
    id: 'colorful',
    label: 'Coloré',
    group: 'vector',
    url: 'https://tiles.example/colorful.json',
    darkVariant: 'https://tiles.example/eclipse.json',
    darkHillshade: 'SHADOW',
  );
  const MapStyleDto satellite = MapStyleDto(
    hillshade: 'FULL',
    id: 'satellite',
    label: 'Satellite',
    group: 'satellite',
    url: 'https://tiles.example/satellite.json',
  );
  const MapStyleDto satelliteShadow = MapStyleDto(
    hillshade: 'SHADOW',
    id: 'sat2',
    label: 'Sat',
    group: 'satellite',
    url: 'https://tiles.example/sat2.json',
  );
  const List<MapStyleDto> styles = <MapStyleDto>[colorful, satellite];

  group('carte claire en thème sombre', () {
    test('garde le style clair, sans changer de ligne', () {
      final ResolvedMapStyle style = resolveMapStyle(
        styles,
        'colorful',
        Brightness.dark,
        lightInDark: true,
      )!;
      expect(style.url, colorful.url);
      expect(style.selectedId, 'colorful');
      expect(style.hasDarkVariant, isTrue);
    });

    test('ne rend jamais une carte sombre sous un thème clair', () {
      for (final bool lightInDark in <bool>[false, true]) {
        expect(
          resolveMapStyle(
            styles,
            'colorful',
            Brightness.light,
            lightInDark: lightInDark,
          )!.url,
          colorful.url,
        );
      }
    });

    test('un fond sans variante sombre le signale', () {
      expect(
        resolveMapStyle(styles, 'satellite', Brightness.dark)!.hasDarkVariant,
        isFalse,
      );
    });

    test('un choix mémorisé avec son ancien suffixe se lit comme son fond', () {
      // Écrit avant MOB-148, quand « (sombre) » et « (clair) » étaient des
      // lignes du sélecteur.
      final ResolvedMapStyle sombre = resolveMapStyle(
        styles,
        'colorful:dark',
        Brightness.light,
      )!;
      expect(sombre.url, colorful.url);
      expect(sombre.selectedId, 'colorful');
      expect(
        resolveMapStyle(styles, 'satellite:light', Brightness.dark)!.selectedId,
        'satellite',
      );
    });
  });

  group('resolveMapStyle', () {
    test('sert la variante sombre quand elle existe', () {
      expect(
        resolveMapStyle(styles, 'colorful', Brightness.dark)!.url,
        colorful.darkVariant,
      );
      expect(
        resolveMapStyle(styles, 'colorful', Brightness.light)!.url,
        colorful.url,
      );
    });

    test('un style sans variante sombre reste utilisable en sombre', () {
      // Escamoter le fond satellite en mode sombre serait pire que de le
      // rendre tel quel.
      final ResolvedMapStyle? r = resolveMapStyle(
        styles,
        'satellite',
        Brightness.dark,
      );
      expect(r!.url, satellite.url);
      expect(r.style.id, 'satellite');
    });

    test('un identifiant mémorisé disparu retombe sur le premier style servi', () {
      // Le contrat peut retirer un fond entre deux versions du serveur : mieux
      // vaut une carte que rien.
      expect(
        resolveMapStyle(styles, 'fond-retire', Brightness.light)!.style.id,
        'colorful',
      );
      expect(
        resolveMapStyle(styles, null, Brightness.light)!.style.id,
        'colorful',
      );
    });

    test('aucun style servi ne rend rien plutôt qu\'une URL inventée', () {
      expect(
        resolveMapStyle(const <MapStyleDto>[], 'colorful', Brightness.light),
        isNull,
      );
    });
  });

  group('compareSemver', () {
    test('ordonne les versions par composante', () {
      expect(compareSemver('1.2.3', '1.2.3'), 0);
      expect(compareSemver('1.2.3', '1.2.4'), lessThan(0));
      expect(compareSemver('1.3.0', '1.2.9'), greaterThan(0));
      expect(compareSemver('2.0.0', '10.0.0'), lessThan(0));
    });

    test('ignore les qualificatifs de pré-version et de build', () {
      // Le plancher porte sur la version livrée, pas sur une RC.
      expect(compareSemver('1.2.3-rc.1', '1.2.3'), 0);
      expect(compareSemver('1.2.3+42', '1.2.3'), 0);
    });

    test('complète une version incomplète par des zéros', () {
      expect(compareSemver('1.2', '1.2.0'), 0);
      expect(compareSemver('1', '1.0.1'), lessThan(0));
    });

    test('une composante illisible vaut zéro plutôt que de lever', () {
      expect(compareSemver('1.x.3', '1.0.3'), 0);
    });
  });

  group('ombrage par fond (BRAND-12)', () {
    test('effectiveHillshadeMode', () {
      expect(effectiveHillshadeMode(colorful, dark: false), HillshadeMode.full);
      expect(
        effectiveHillshadeMode(colorful, dark: true),
        HillshadeMode.shadow,
      );
      expect(
        effectiveHillshadeMode(satelliteShadow, dark: true),
        HillshadeMode.shadow,
      );
      expect(effectiveHillshadeMode(satellite, dark: true), HillshadeMode.full);
      const MapStyleDto odd = MapStyleDto(
        hillshade: 'WHATEVER',
        id: 'x',
        label: 'x',
        group: 'x',
        url: 'u',
      );
      expect(effectiveHillshadeMode(odd, dark: false), HillshadeMode.full);
    });

    test('resolveMapStyle porte le rendu et le mode', () {
      final ResolvedMapStyle dark = resolveMapStyle(
        styles,
        'colorful',
        Brightness.dark,
      )!;
      expect(dark.dark, isTrue);
      expect(dark.hillshadeMode, HillshadeMode.shadow);
      final ResolvedMapStyle light = resolveMapStyle(
        styles,
        'colorful',
        Brightness.dark,
        lightInDark: true,
      )!;
      expect(light.dark, isFalse);
      expect(light.hillshadeMode, HillshadeMode.full);
      final ResolvedMapStyle noVariant = resolveMapStyle(
        <MapStyleDto>[satelliteShadow],
        'sat2',
        Brightness.dark,
      )!;
      expect(noVariant.dark, isFalse);
      expect(noVariant.hillshadeMode, HillshadeMode.shadow);
    });

    test('le ton suit le fond rendu, pas le thème', () {
      // Fond vectoriel : sombre seulement par sa variante sombre.
      expect(
        resolveMapStyle(styles, 'colorful', Brightness.light)!.tone,
        MapTone.light,
      );
      expect(
        resolveMapStyle(styles, 'colorful', Brightness.dark)!.tone,
        MapTone.dark,
      );
      expect(
        resolveMapStyle(
          styles,
          'colorful',
          Brightness.dark,
          lightInDark: true,
        )!.tone,
        MapTone.light,
      );
      // Un satellite est sombre à toute heure, même sans variante.
      expect(
        resolveMapStyle(styles, 'satellite', Brightness.light)!.tone,
        MapTone.dark,
      );
      expect(
        resolveMapStyle(
          styles,
          'satellite',
          Brightness.dark,
          lightInDark: true,
        )!.tone,
        MapTone.dark,
      );
    });
  });

  // cycling-style ≥ 1.1.0 publie chaque variante par langue (ledger `MOB-241`).
  group('libellés dans la langue de l\'app', () {
    const MapStyleDto road = MapStyleDto(
      hillshade: 'FULL',
      id: 'cycling-road',
      label: 'Route',
      group: 'vector',
      url: 'https://cdn.example/style-road.json',
      darkVariant: 'https://cdn.example/style-road-dark.json',
      labels: <MapStyleLabelsDto>[
        MapStyleLabelsDto(
          language: 'en',
          url: 'https://cdn.example/style-road.en.json',
          darkVariant: 'https://cdn.example/style-road-dark.en.json',
        ),
        MapStyleLabelsDto(
          language: 'fr',
          url: 'https://cdn.example/style-road.fr.json',
          darkVariant: 'https://cdn.example/style-road-dark.fr.json',
        ),
      ],
    );
    const List<MapStyleDto> served = <MapStyleDto>[road, satellite];

    test('charge le document de la langue, clair ou sombre', () {
      expect(
        resolveMapStyle(
          served,
          'cycling-road',
          Brightness.light,
          language: 'fr',
        )!.url,
        'https://cdn.example/style-road.fr.json',
      );
      expect(
        resolveMapStyle(
          served,
          'cycling-road',
          Brightness.dark,
          language: 'fr',
        )!.url,
        'https://cdn.example/style-road-dark.fr.json',
      );
      expect(
        resolveMapStyle(
          served,
          'cycling-road',
          Brightness.light,
          language: 'en-GB',
        )!.url,
        'https://cdn.example/style-road.en.json',
      );
    });

    test('« Carte claire » garde la langue', () {
      expect(
        resolveMapStyle(
          served,
          'cycling-road',
          Brightness.dark,
          lightInDark: true,
          language: 'fr',
        )!.url,
        'https://cdn.example/style-road.fr.json',
      );
    });

    test('retombe sur url / darkVariant pour une langue non annoncée', () {
      expect(
        resolveMapStyle(
          served,
          'cycling-road',
          Brightness.light,
          language: 'de',
        )!.url,
        road.url,
      );
      expect(
        resolveMapStyle(served, 'cycling-road', Brightness.dark)!.url,
        road.darkVariant,
      );
      expect(
        resolveMapStyle(
          served,
          'satellite',
          Brightness.light,
          language: 'fr',
        )!.url,
        satellite.url,
      );
    });
  });
}
