import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:maplibre/maplibre.dart';
import 'package:maplibre_platform_interface/maplibre_platform_interface.dart'
    show StyleBackend;
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/map/pdl_map_controller.dart';
import 'package:pedalons/core/pdl/map/pdl_waypoint_mark.dart';

/// Ce que la carte envoie au moteur natif ne dépend pas de la locale
/// (docs/LEDGER_*.md MOB-198).
///
/// La piste d'une carte vide en français seulement : un nombre formaté selon
/// la locale (« 45,5 ») dans une expression de style, un GeoJSON ou une URL,
/// que MapLibre refuserait. Ici, chaque commande que reçoit le style — couches
/// en JSON, sources, données GeoJSON, propriétés, filtres — est enregistrée
/// sous `fr` puis sous `en`, et les deux enregistrements sont identiques.
class _Recorder implements StyleBackend {
  final List<String> log = <String>[];

  static String _enc(Object? value) => jsonEncode(
    value,
    toEncodable: (Object? o) {
      try {
        return (o as dynamic).toJson();
      } on Object {
        return o.toString();
      }
    },
  );

  @override
  Future<void> addLayer(
    Map<String, Object?> json, {
    String? belowLayerId,
  }) async => log.add('addLayer ${_enc(json)} below=$belowLayerId');

  @override
  Future<void> removeLayer(String id) async => log.add('removeLayer $id');

  @override
  Future<void> moveLayer(String id, {String? belowLayerId}) async =>
      log.add('moveLayer $id below=$belowLayerId');

  @override
  void setLayerProperty(
    String layerId,
    String name,
    Object? value, {
    required bool layout,
  }) => log.add('set $layerId $name ${_enc(value)}');

  @override
  void setFilter(String layerId, Object? filter) =>
      log.add('filter $layerId ${_enc(filter)}');

  @override
  void setZoomRange(String layerId, double minZoom, double maxZoom) =>
      log.add('zoom $layerId $minZoom $maxZoom');

  @override
  Future<void> addSource(Source source) async =>
      log.add('addSource ${source.id} ${_enc(source)}');

  @override
  Future<void> removeSource(String id) async => log.add('removeSource $id');

  @override
  Future<void> setGeoJsonData(String id, GeoJsonData data) async =>
      log.add('data $id ${data.toText()}');

  @override
  Future<void> setGeoJsonUrl(String id, String url) async =>
      log.add('url $id $url');

  @override
  Future<void> setImageCoordinates(String id, LngLatQuad coordinates) async =>
      log.add('imageCoordinates $id ${_enc(coordinates)}');

  @override
  Future<void> setTiles(
    String id,
    List<String> tiles,
    Map<String, Object?> specification,
  ) async => log.add('tiles $id $tiles ${_enc(specification)}');

  @override
  Future<void> setTileJsonUrl(
    String id,
    String url,
    Map<String, Object?> specification,
  ) async => log.add('tileJson $id $url ${_enc(specification)}');

  @override
  void setFeatureState(FeatureRef feature, Map<String, Object?> state) =>
      log.add('featureState ${_enc(feature)} ${_enc(state)}');

  @override
  void removeFeatureState(
    String sourceId, {
    String? sourceLayer,
    Object? id,
    String? key,
  }) => log.add('removeFeatureState $sourceId $id $key');

  @override
  void setGlobalStateProperty(String name, Object? value) =>
      log.add('global $name ${_enc(value)}');

  @override
  void setRootProperty(String name, Map<String, Object?>? json) =>
      log.add('root $name ${_enc(json)}');

  @override
  Future<void> setImageSourceImage(ImageSource source) async =>
      log.add('imageSource ${source.id}');

  @override
  Future<void> invalidateSourceTiles(
    String id,
    SourceTileSelection tiles,
  ) async => log.add('invalidate $id');

  @override
  void setTransition(StyleTransition transition) =>
      log.add('transition ${_enc(transition)}');
}

class _RecordingStyle extends Fake implements StyleController {
  _RecordingStyle() {
    _sources = StyleSources(recorder, layers: () => _layers);
    _layers = StyleLayers(recorder, sources: _sources);
  }

  final _Recorder recorder = _Recorder();
  late final StyleSources _sources;
  late final StyleLayers _layers;

  @override
  StyleSources get sources => _sources;

  @override
  StyleLayers get layers => _layers;

  @override
  Future<void> addImage(
    String id,
    Uint8List bytes, {
    double pixelRatio = 1,
    StyleImageOptions options = const StyleImageOptions(),
  }) async => recorder.log.add('image $id @$pixelRatio');
}

/// Des coordonnées à décimales, du Beaufortain.
List<List<double>> _line(double lon0, double lat0) => <List<double>>[
  for (int i = 0; i <= 12; i++) <double>[lon0 + i * 0.0123, lat0 + i * 0.0071],
];

const PdlWaypointMark _mark = PdlWaypointMark(
  glyph: IconData(0xe318, fontFamily: 'MaterialIcons'),
  disc: Color(0xFFFD7E14),
  onDisc: Color(0xFFFFFFFF),
);

/// Pose une carte complète — deux étapes dont une tiretée, deux points de
/// passage, départ, arrivée, sélection — et rend ce que le style a reçu.
Future<List<String>> _drawUnder(String locale) async {
  await initializeDateFormatting(locale);
  return Intl.withLocale(locale, () async {
    final PdlMapController controller = PdlMapController();
    final _RecordingStyle style = _RecordingStyle();
    await controller.setContent(
      tracks: <PdlMapTrack>[
        PdlMapTrack(
          id: 's1',
          color: const Color(0xFF1C7ED6),
          lines: <List<List<double>>>[_line(6.3912, 45.5104)],
        ),
        PdlMapTrack(
          id: 's2',
          color: const Color(0xFFE8590C),
          dashed: true,
          lines: <List<List<double>>>[_line(6.4825, 45.6381)],
        ),
      ],
      waypoints: const <PdlMapWaypoint>[
        PdlMapWaypoint(
          key: 'w1',
          lon: 6.5012,
          lat: 45.6123,
          iconId: 'SUPPLY',
          mark: _mark,
          label: 'Col du Pré',
          priority: 6,
        ),
        PdlMapWaypoint(
          key: 'w2',
          lon: 6.5523,
          lat: 45.6555,
          iconId: 'WATER',
          mark: _mark,
          priority: 3,
        ),
      ],
      start: const PdlMapPoint(lon: 6.5723, lat: 45.718, label: 'Beaufort'),
      end: const PdlMapPoint(lon: 6.5856, lat: 45.6878, label: 'Arêches'),
    );
    await controller.attachStyle(style);
    await controller.waypointLabels;
    await controller.select('s2');
    controller.dispose();
    return style.recorder.log;
  });
}

void main() {
  test('fr et en : le style reçoit exactement les mêmes commandes', () async {
    final List<String> fr = await _drawUnder('fr');
    final List<String> en = await _drawUnder('en');

    expect(fr, isNotEmpty);
    // Une couche par étape, et des coordonnées écrites avec un point.
    expect(fr.where((String c) => c.startsWith('addLayer')), isNotEmpty);
    expect(fr.join('\n'), contains('6.3912'));
    expect(fr.join('\n'), isNot(contains('6,3912')));
    expect(listEquals(fr, en), isTrue, reason: _firstDiff(fr, en));
  });
}

String _firstDiff(List<String> a, List<String> b) {
  for (int i = 0; i < a.length && i < b.length; i++) {
    if (a[i] != b[i]) return 'commande $i :\n fr: ${a[i]}\n en: ${b[i]}';
  }
  return 'longueurs ${a.length} et ${b.length}';
}
