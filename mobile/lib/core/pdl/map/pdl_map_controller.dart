import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:maplibre/maplibre.dart';
import 'package:material_ui/material_ui.dart';

import '../../geo/polyline_index.dart';
import '../../theme/map_colors.generated.dart';
import '../../theme/pdl_tokens.dart';
import 'pdl_contours.dart';
import 'pdl_hillshade_placement.dart';
import 'pdl_map.dart';
import 'pdl_map_camera.dart';
import 'pdl_mass_layer.dart';
import 'pdl_route_arrow.dart';
import 'pdl_waypoint_mark.dart';

/// Le rôle d'un tracé : ce qui fixe sa largeur et son liseré (`MapStroke`).
///
/// La **couleur** vient de l'appelant (`MapPalette`) ; le rôle dit seulement
/// quel trait lui va. L'ordre de dessin le suit : `climb` tout au fond, puis
/// `muted` et `ghost`,
/// puis `track`, puis le tracé sélectionné, puis `changed` au-dessus de tout.
enum PdlTrackStroke {
  /// Un tracé ordinaire (`MapStroke.track`).
  track,

  /// Un tracé en retrait, toujours tireté (`MapStroke.trackMuted`).
  muted,

  /// La portion modifiée d'une retouche (`MapStroke.trackChanged`).
  changed,

  /// Une ligne fantôme, toujours tiretée (`MapStroke.trackGhost`).
  ghost,

  /// Le liseré épais d'une montée, sous le tracé (`MapStroke.climb`), et celui
  /// de la montée ouverte (`MapStroke.climbSelected`) — docs/LEDGER_*.md
  /// MOB-264. Au fond de tout : le tracé garde sa pente par-dessus.
  climb,
  climbSelected,
}

/// Un tracé à dessiner, **sans aucun DTO**.
///
/// `core/pdl/map` ne connaît ni `RouteDetailDto`, ni `RideGroupDto`, ni
/// `TripStageDto` : il ne sait que des listes de coordonnées, une couleur et un
/// identifiant. C'est `features/…` qui convertit. La règle de revue du module
/// (`README.md`) le rend vérifiable.
@immutable
class PdlMapTrack {
  const PdlMapTrack({
    required this.id,
    required this.lines,
    required this.color,
    this.label,
    this.segmentColors,
    this.stroke = PdlTrackStroke.track,
    this.dashed = false,
    this.dashedSegments,
  });

  /// Identité du tracé. Elle finit dans le `layerId` de la couche MapLibre,
  /// que [PdlMapController.trackIdAt] relit sur `RenderedFeature.layerId`
  /// (§1.0.3-7).
  ///
  /// Doit donc être un identifiant stable et sans caractère exotique — un TSID
  /// ou un index suffisent.
  final String id;

  /// Une ou plusieurs LineStrings GeoJSON, chacune `[lon, lat]`,
  /// `[lon, lat, alt]` ou `[lon, lat, alt, m]`.
  final List<List<List<double>>> lines;

  /// Couleur du trait. Vient de `MapPalette` (le ton du fond rendu) : jamais
  /// choisie ici.
  final Color color;

  /// Libellé facultatif, à l'usage de l'appelant (légende, carte flottante).
  /// `core/pdl` ne l'affiche pas et ne le traduit pas.
  final String? label;

  /// Couleur **par segment**, une entrée par intervalle entre deux sommets
  /// consécutifs, `lines` aplaties dans l'ordre.
  ///
  /// C'est la colorisation par pente de la fiche parcours. Elle ne passe pas
  /// par `line-gradient`, qui exige `lineMetrics` sur la source et n'accepte
  /// qu'une progression le long d'**une** ligne : chaque segment devient une
  /// entité GeoJSON portant sa couleur, et la couche lit `['get', 'color']`.
  ///
  /// Une entrée manquante ou une liste trop courte fait retomber le segment sur
  /// [color] — on ne devine pas une teinte.
  final List<Color>? segmentColors;

  bool get isSegmented => segmentColors != null && segmentColors!.isNotEmpty;

  /// Le rôle du tracé : sa largeur et son liseré. Défaut [PdlTrackStroke.track].
  final PdlTrackStroke stroke;

  /// Tout le tracé en tireté (le trait de `MapStroke.trackMuted`, à la largeur
  /// du rôle) : les couleurs de `multiTrack` qui rebouclent. Le liseré reste
  /// plein.
  final bool dashed;

  /// Un indicateur par intervalle, parallèle à [segmentColors] : `true` pour un
  /// tronçon en tireté (une ligne droite du planificateur). Une entrée
  /// manquante vaut `false`.
  final List<bool>? dashedSegments;

  /// Le tracé entier est tireté, par son rôle ou par [dashed].
  bool get isWhollyDashed =>
      dashed ||
      stroke == PdlTrackStroke.muted ||
      stroke == PdlTrackStroke.ghost;

  /// Au moins un tronçon est tireté.
  bool get hasDashes =>
      isWhollyDashed || (dashedSegments?.any((bool d) => d) ?? false);

  /// Égalité **de valeur**, avec les géométries comparées par référence.
  ///
  /// Les écrans reconstruisent leur liste de tracés à chaque `build` (une
  /// `List` neuve, des `PdlMapTrack` neufs) mais les coordonnées, elles,
  /// viennent du DTO mis en cache par le provider : ce sont les *mêmes* objets
  /// d'un `build` à l'autre. Comparer les lignes par `identical` coûte donc
  /// quelques nanosecondes là où un `listEquals` profond parcourrait 3 000
  /// sommets, et suffit à ce que [PdlMap] ne repose pas ses couches — donc à ce
  /// que la caméra ne soit pas bousculée — quand rien n'a changé.
  @override
  bool operator ==(Object other) =>
      other is PdlMapTrack &&
      other.id == id &&
      other.color == color &&
      other.label == label &&
      other.stroke == stroke &&
      other.dashed == dashed &&
      _sameLines(other.lines, lines) &&
      listEquals(other.segmentColors, segmentColors) &&
      listEquals(other.dashedSegments, dashedSegments);

  @override
  int get hashCode => Object.hash(id, color, label, lines.length);

  static bool _sameLines(
    List<List<List<double>>> a,
    List<List<List<double>>> b,
  ) {
    if (identical(a, b)) return true;
    if (a.length != b.length) return false;
    for (int i = 0; i < a.length; i++) {
      if (!identical(a[i], b[i]) && !listEquals(a[i], b[i])) return false;
    }
    return true;
  }
}

/// Un point remarquable : départ, arrivée, point de passage, borne
/// kilométrique.
@immutable
class PdlMapPoint {
  const PdlMapPoint({required this.lon, required this.lat, this.label});

  final double lon;
  final double lat;

  /// Texte déjà localisé par l'appelant, ou `null`.
  final String? label;

  /// Égalité de valeur : les écrans reconstruisent leurs points à chaque
  /// `build`, et sans elle `PdlMap` croirait le départ et l'arrivée changés à
  /// chaque image.
  @override
  bool operator ==(Object other) =>
      other is PdlMapPoint &&
      other.lon == lon &&
      other.lat == lat &&
      other.label == label;

  @override
  int get hashCode => Object.hash(lon, lat, label);
}

/// Une boîte englobante, en degrés WGS84.
///
/// Le pendant DTO-libre de `BoundsDto` : `GET …/routes/bounds` est converti par
/// l'écran, pas par la bibliothèque.
@immutable
class PdlMapBox {
  const PdlMapBox({
    required this.minLon,
    required this.minLat,
    required this.maxLon,
    required this.maxLat,
  });

  final double minLon;
  final double minLat;
  final double maxLon;
  final double maxLat;

  /// Une boîte réduite à un point — la région visible d'une vue native qui
  /// n'a pas encore de taille.
  bool get isPoint => maxLon <= minLon && maxLat <= minLat;

  /// Boîte englobant les tracés donnés, ou `null` s'ils sont tous vides.
  static PdlMapBox? ofTracks(Iterable<PdlMapTrack> tracks) {
    double? minLon, minLat, maxLon, maxLat;
    for (final PdlMapTrack t in tracks) {
      for (final List<List<double>> line in t.lines) {
        for (final List<double> c in line) {
          if (c.length < 2) continue;
          minLon = minLon == null || c[0] < minLon ? c[0] : minLon;
          maxLon = maxLon == null || c[0] > maxLon ? c[0] : maxLon;
          minLat = minLat == null || c[1] < minLat ? c[1] : minLat;
          maxLat = maxLat == null || c[1] > maxLat ? c[1] : maxLat;
        }
      }
    }
    if (minLon == null) return null;
    return PdlMapBox(
      minLon: minLon,
      minLat: minLat!,
      maxLon: maxLon!,
      maxLat: maxLat!,
    );
  }

  /// Boîte englobant les points donnés, ou `null` s'il n'y en a aucun.
  static PdlMapBox? ofPoints(Iterable<PdlMapPoint> points) {
    double? minLon, minLat, maxLon, maxLat;
    for (final PdlMapPoint p in points) {
      minLon = minLon == null || p.lon < minLon ? p.lon : minLon;
      maxLon = maxLon == null || p.lon > maxLon ? p.lon : maxLon;
      minLat = minLat == null || p.lat < minLat ? p.lat : minLat;
      maxLat = maxLat == null || p.lat > maxLat ? p.lat : maxLat;
    }
    if (minLon == null) return null;
    return PdlMapBox(
      minLon: minLon,
      minLat: minLat!,
      maxLon: maxLon!,
      maxLat: maxLat!,
    );
  }

  /// Vrai si `this` couvre [other], à [slack] degrés près.
  ///
  /// La tolérance absorbe l'arrondi de la projection : `fitBounds` cadre au
  /// pixel, et la région rendue peut manquer la boîte demandée d'un cheveu sans
  /// que rien ne soit mal cadré. 1e-6° ≈ 10 cm.
  bool contains(PdlMapBox other, {double slack = 1e-6}) =>
      minLon <= other.minLon + slack &&
      minLat <= other.minLat + slack &&
      maxLon >= other.maxLon - slack &&
      maxLat >= other.maxLat - slack;

  /// La plus petite boîte contenant `this` et [other].
  PdlMapBox union(PdlMapBox other) => PdlMapBox(
    minLon: minLon < other.minLon ? minLon : other.minLon,
    minLat: minLat < other.minLat ? minLat : other.minLat,
    maxLon: maxLon > other.maxLon ? maxLon : other.maxLon,
    maxLat: maxLat > other.maxLat ? maxLat : other.maxLat,
  );

  /// La même boîte, élargie pour couvrir au moins [minSpan] degrés dans chaque
  /// dimension.
  ///
  /// Une boîte dégénérée — un parcours réduit à un point, un secteur d'annonce,
  /// une sortie dont un seul groupe a une géométrie — a un `span` nul :
  /// `fitBounds` y répond par un zoom maximal, c'est-à-dire une rue au hasard.
  /// 0,004° ≈ 400 m, l'échelle à laquelle un point isolé se lit.
  PdlMapBox expandedToMinSpan([double minSpan = 0.004]) {
    final double dLon = (minSpan - (maxLon - minLon)) / 2;
    final double dLat = (minSpan - (maxLat - minLat)) / 2;
    if (dLon <= 0 && dLat <= 0) return this;
    final double padLon = dLon > 0 ? dLon : 0;
    final double padLat = dLat > 0 ? dLat : 0;
    return PdlMapBox(
      minLon: minLon - padLon,
      minLat: minLat - padLat,
      maxLon: maxLon + padLon,
      maxLat: maxLat + padLat,
    );
  }

  GeoBox toGeoBox() =>
      GeoBox(west: minLon, south: minLat, east: maxLon, north: maxLat);

  static PdlMapBox fromGeoBox(GeoBox b) => PdlMapBox(
    minLon: b.west,
    minLat: b.south,
    maxLon: b.east,
    maxLat: b.north,
  );

  @override
  bool operator ==(Object other) =>
      other is PdlMapBox &&
      other.minLon == minLon &&
      other.minLat == minLat &&
      other.maxLon == maxLon &&
      other.maxLat == maxLat;

  @override
  int get hashCode => Object.hash(minLon, minLat, maxLon, maxLat);

  @override
  String toString() => 'PdlMapBox($minLon, $minLat, $maxLon, $maxLat)';
}

/// Comment les tuiles d'un MNT codent l'altitude dans leurs pixels.
enum PdlDemEncoding { mapbox, terrarium }

/// La source d'élévation dont l'ombrage du relief est tiré, **sans DTO**.
///
/// [url] est une URL de TileJSON, jamais écrite ici : elle vient de
/// `ConfigDto.terrain`, comme les fonds de carte. C'est ce document qui déclare
/// l'encodage du MNT (Terrarium chez Mapterhorn), et l'appelant le relit pour
/// remplir [encoding] : `maplibre` écrit toujours un encodage dans la
/// source, Mapbox par défaut, qui l'emporte sur celui du TileJSON — des tuiles
/// Terrarium lues en Mapbox couvrent la Beauce de falaises (ledger `MOB-181`).
@immutable
class PdlHillshade {
  const PdlHillshade({
    required this.url,
    required this.encoding,
    required this.shadowColor,
    required this.highlightColor,
    this.exaggeration = 0.4,
    this.belowLayerId,
  });

  /// L'URL du TileJSON décrivant des tuiles raster-DEM.
  final String url;

  /// L'encodage que déclare le TileJSON de [url].
  final PdlDemEncoding encoding;

  final Color shadowColor;
  final Color highlightColor;

  /// L'amplitude du relief. 0,4 comme le web : au-delà, le relief écrase le
  /// tracé, qui est ce qu'on est venu regarder.
  final double exaggeration;

  /// L'id d'une couche du style sous laquelle poser l'ombrage, servi par le
  /// fond ; `null` = règle de repli (`hillshadeBelowLayerId`, BRAND-12).
  final String? belowLayerId;

  @override
  bool operator ==(Object other) =>
      other is PdlHillshade &&
      other.belowLayerId == belowLayerId &&
      other.url == url &&
      other.encoding == encoding &&
      other.shadowColor == shadowColor &&
      other.highlightColor == highlightColor &&
      other.exaggeration == exaggeration;

  @override
  int get hashCode => Object.hash(
    url,
    encoding,
    shadowColor,
    highlightColor,
    exaggeration,
    belowLayerId,
  );
}

/// Une borne kilométrique calculée le long d'un tracé.
@immutable
class PdlKmMarker {
  const PdlKmMarker({
    required this.lon,
    required this.lat,
    required this.label,
    this.rank = 0,
  });

  final double lon;
  final double lat;

  /// Qui cède la place quand les bornes se toucheraient : voir [pdlKmMarkerRank].
  final int rank;

  /// Le nombre d'unités (kilomètres ou milles), en clair. `core/pdl` ne formate pas d'unité :
  /// c'est l'appelant qui décide s'il écrit « 10 » ou « 6.2 ».
  final String label;
}

/// Pas des bornes kilométriques, en kilomètres, selon la longueur du tracé.
///
/// Repris tel quel de `route_map.dart` : c'est un des deux morceaux que la
/// réécriture devait **conserver**.
int pdlKmMarkerIntervalKm(double distanceKm) {
  if (distanceKm < 10) return 1;
  if (distanceKm < 20) return 2;
  if (distanceKm < 50) return 5;
  return 10;
}

/// Quelles bornes résistent quand elles se touchent (ledger `MOB-119`, le
/// pendant de `WEB-144`) : les distances les plus rondes d'abord, pour que
/// celles qui restent se lisent 100, 50, 150… Ne dépend pas du zoom.
int pdlKmMarkerRank(int km) {
  const List<int> steps = <int>[100, 50, 20, 10, 5, 2];
  final int rank = steps.indexWhere((int step) => km % step == 0);
  return rank == -1 ? steps.length : rank;
}

/// Les bornes kilométriques d'un tracé, interpolées sur la polyligne.
///
/// S'appuie sur [PolylineIndex] (F-TE-4), qui sait déjà lire la 4ᵉ composante
/// `G3DM` quand elle porte le cumul et retomber sur la haversine sinon — le
/// calcul recopié dans `route_map.dart` disparaît donc, sans changer le
/// résultat.
List<PdlKmMarker> computePdlKmMarkers(
  Iterable<List<List<double>>> lines, {
  double? totalMeters,
  String Function(int km)? formatKm,
  double unitMeters = 1000,
}) {
  final PolylineIndex index = PolylineIndex.fromLineStrings(lines);
  if (index.isEmpty) return const <PdlKmMarker>[];

  final double total = (totalMeters != null && totalMeters > 0)
      ? totalMeters
      : index.totalDistance;
  if (total <= 0) return const <PdlKmMarker>[];

  // [unitMeters] : 1000 en métrique, un mille en impérial — les bornes
  // tombent alors sur les milles ronds (ledger `MOB-175`).
  final double intervalM =
      pdlKmMarkerIntervalKm(total / unitMeters) * unitMeters;
  final String Function(int) label = formatKm ?? (int km) => '$km';

  final List<PdlKmMarker> markers = <PdlKmMarker>[];
  for (double d = intervalM; d < total; d += intervalM) {
    final LngLat? p = index.positionAt(d);
    if (p == null) continue;
    final int km = (d / unitMeters).round();
    markers.add(
      PdlKmMarker(
        lon: p.lng,
        lat: p.lat,
        label: label(km),
        rank: pdlKmMarkerRank(km),
      ),
    );
  }
  return markers;
}

/// Le contrôleur d'une carte Pédalons.
///
/// Il porte ce que `MapLibreMap` ne porte pas : les couches de tracés, la
/// sélection, et le cadrage. Il ne construit rien — il est piloté par [PdlMap],
/// qui lui passe le `MapController` et le `StyleController` dès qu'ils
/// existent, et il survit au rechargement d'un style (changement de fond de
/// carte), où **toutes les couches ajoutées sont perdues** et doivent être
/// réappliquées.
class PdlMapController extends ChangeNotifier {
  PdlMapController({this.layerPrefix = 'pdl-track'});

  /// Préfixe des identifiants de couche. `ride-track` sur l'écran 12,
  /// `stage-track` sur l'écran 24 — le contrat du §1.3.2.
  final String layerPrefix;

  static const double _endpointRadius = 8;
  static const double _endpointStroke = 2;

  /// Du centre d'un point de départ ou d'arrivée à son bord, contour compris :
  /// ce que les marqueurs laissent visible.
  static const double endpointExtent = _endpointRadius + _endpointStroke;

  MapController? _map;
  StyleController? _style;

  List<PdlMapTrack> _tracks = const <PdlMapTrack>[];
  List<PdlMapWaypoint> _waypoints = const <PdlMapWaypoint>[];
  String? _focusKey;
  PdlMapPoint? _start;
  PdlMapPoint? _end;
  String? _selectedId;
  PdlMapPoint? _cursor;
  PdlHillshade? _hillshade;
  PdlContours? _contours;
  bool _styleReady = false;
  String? _massTileUrl;
  PdlMassStyle _massStyle = PdlMassStyle.traces;

  /// La palette du ton du fond rendu (`MapPalette.light` jusqu'au premier
  /// [setTone]) : liseré, masse, couleurs des marqueurs et des chevrons.
  MapPalette _palette = MapPalette.light;

  /// Les couches de tracé réellement posées dans le style, dans leur ordre de
  /// dessin. Elles y restent jusqu'au prochain [_applyAll], qui doit les
  /// retirer **avant** leur source : MapLibre refuse de retirer une source
  /// encore employée par une couche (sur iOS, en silence), et l'`addSource`
  /// suivant lève alors « already exists ».
  final List<String> _drawnLayers = <String>[];

  /// La pose en cours, s'il y en a une ; voir [_applyAll].
  Future<void>? _applying;
  bool _applyRequested = false;

  String get _sourceId => '$layerPrefix-src';
  String get _pointsSourceId => '$layerPrefix-points';
  String get _waypointsSourceId => '$layerPrefix-waypoints';
  String get _waypointFocusSourceId => '$layerPrefix-waypoint-focus';
  String get _waypointHaloLayerId => '$layerPrefix-waypoints-halo';
  String get _waypointIconLayerId => '$layerPrefix-waypoints-icon';
  String get _waypointLabelLayerId => '$layerPrefix-waypoints-label';
  String get _cursorSourceId => '$layerPrefix-cursor';
  String get _hillshadeSourceId => '$layerPrefix-hillshade';
  String get _contoursSourceId => '$layerPrefix-contours';
  String get _massSourceId => '$layerPrefix-mass-src';
  String get _arrowsSourceId => '$layerPrefix-arrows';
  String get _arrowsLayerId => '$_arrowsSourceId-layer';

  /// L'identifiant de la couche de masse — public parce que l'écran en a besoin
  /// pour interroger les entités sous le doigt.
  String get massLayerId => '$layerPrefix-mass';

  MapController? get map => _map;

  /// Vrai quand un style est chargé et les couches posées : avant cela, tout
  /// appel de dessin est mémorisé mais sans effet visible.
  bool get isStyleReady => _styleReady;

  String? get selectedTrackId => _selectedId;

  List<PdlMapTrack> get tracks => List<PdlMapTrack>.unmodifiable(_tracks);

  /// La région visible, ou `null` avant le premier cadre.
  PdlMapBox? get visibleBox {
    final MapController? m = _map;
    if (m == null) return null;
    try {
      return PdlMapBox.fromGeoBox(m.getVisibleBounds());
    } catch (_) {
      // `getVisibleBounds` lève tant que la vue native n'a pas de taille.
      return null;
    }
  }

  void attachMap(MapController controller) {
    _map = controller;
  }

  /// Appelé sur `onStyleLoaded`. Repose l'intégralité des couches : un
  /// changement de fond de carte les efface toutes.
  Future<void> attachStyle(StyleController style) async {
    _style = style;
    _styleReady = false;
    _drawnLayers.clear();
    await _applyAll();
    // L'écran a pu se fermer pendant que les couches se posaient (un lien
    // ouvert juste après, ledger `MOB-79`) : plus personne à prévenir.
    if (_disposed) return;
    _styleReady = true;
    notifyListeners();
  }

  bool _disposed = false;

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  void detachStyle() {
    _style = null;
    _styleReady = false;
    _drawnLayers.clear();
  }

  Future<void> setContent({
    required List<PdlMapTrack> tracks,
    List<PdlMapWaypoint> waypoints = const <PdlMapWaypoint>[],
    PdlMapPoint? start,
    PdlMapPoint? end,
  }) async {
    _tracks = tracks;
    _waypoints = waypoints;
    _start = start;
    _end = end;
    if (_selectedId != null &&
        !tracks.any((PdlMapTrack t) => t.id == _selectedId)) {
      _selectedId = null;
    }
    // Un tracé seul est implicitement le tracé sélectionné : sinon il
    // s'afficherait à l'opacité des tracés de fond (0,5), illisible sur une
    // fiche parcours.
    if (_selectedId == null && tracks.length == 1) {
      _selectedId = tracks.first.id;
    }
    if (_style != null) await _applyAll();
    // Même garde qu'[attachStyle] : l'écran a pu se fermer pendant que les
    // couches se posaient (signaler un parcours puis revenir en arrière).
    if (_disposed) return;
    notifyListeners();
  }

  /// Allume ou éteint l'ombrage du relief, ou en change la source.
  ///
  /// Repose toutes les couches : MapLibre n'a pas de `zIndex`, et l'ombrage doit
  /// rester **sous** les tracés — sinon il les voile. C'est le même prix qu'un
  /// changement de contenu, et il n'est payé qu'à la bascule de l'interrupteur.
  Future<void> setHillshade(PdlHillshade? hillshade) async {
    if (_hillshade == hillshade) return;
    _hillshade = hillshade;
    if (_style != null) await _applyAll();
    if (_disposed) return;
    notifyListeners();
  }

  /// Allume ou éteint les courbes de niveau, ou en change la source.
  ///
  /// Repose toutes les couches, pour la même raison que [setHillshade].
  Future<void> setContours(PdlContours? contours) async {
    if (_contours == contours) return;
    _contours = contours;
    if (_style != null) await _applyAll();
    if (_disposed) return;
    notifyListeners();
  }

  /// L'URL de la couche de masse, ou `null` pour l'effacer, et son [style] —
  /// **d'un seul geste** : séparés, la couche de chaleur lirait un instant la
  /// tuile des tracés, où elle ne trouve rien.
  ///
  /// Reçoit une **chaîne**, jamais un DTO : `core/pdl` ne connaît aucune API.
  /// C'est `features/routes/data/route_tile_urls.dart` qui la fabrique.
  ///
  /// La comparaison en tête n'est pas une optimisation. L'URL porte le jeton,
  /// donc elle *est* la clé de cache de MapLibre : sans ce garde-fou, chaque
  /// `build` de l'écran viderait le cache de tuiles et retéléchargerait la vue
  /// entière — plusieurs fois par seconde pendant une animation.
  ///
  /// Le remplacement passe par [_applyAll] plutôt que par un simple
  /// retrait/ajout, et ce n'est pas de la paresse : rajouter une couche la
  /// remonte au sommet du style. Reposer toute la pile est la seule façon de
  /// garantir que le tracé sélectionné, les marqueurs et le réticule restent
  /// **au-dessus** de la masse après un renouvellement de jeton — c'est-à-dire
  /// douze minutes après l'ouverture, ce qu'aucun test de démarrage ne verrait.
  Future<void> setMassTiles(
    String? template, {
    PdlMassStyle style = PdlMassStyle.traces,
  }) async {
    if (template == _massTileUrl && style == _massStyle) return;
    _massTileUrl = template;
    _massStyle = style;
    if (_style == null) return;
    await _applyAll();
  }

  String? get massTileUrl => _massTileUrl;
  PdlMassStyle get massStyle => _massStyle;

  /// Les propriétés de l'entité de masse sous [screenPoint], ou `null`.
  ///
  /// **Pourquoi pas [trackIdAt]** : celui-ci déduit le tracé du *nom de la
  /// couche*, une couche GeoJSON par tracé. Sur une source vectorielle tous les
  /// parcours sont dans une seule couche : ce sont les propriétés de l'entité
  /// qui les distinguent — exactement ce que lit la carte web,
  /// `event.features[0].properties`.
  ///
  /// Rend la `Map` brute : `core/pdl` ne connaît aucun DTO, c'est l'appelant
  /// qui interprète `slug`, `name`, `team_slug`, `distance`, `elevation_gain`.
  ///
  /// En [PdlMassStyle.heat], de tous ceux qui se superposent, **le plus roulé** :
  /// c'est celui que la carte dessine au-dessus.
  Future<Map<String, Object?>?> massFeatureAt(
    Offset screenPoint, {
    double tolerance = 12,
  }) async {
    final MapController? m = _map;
    if (m == null || _massTileUrl == null) return null;
    // La même croix de sondage que [trackIdAt] : un trait de quelques pixels
    // ne se touche pas au pixel près, et l'API n'offre pas de tolérance.
    for (final Offset probe in _probesAround(screenPoint, tolerance)) {
      try {
        final List<RenderedFeature> hits = await m.queryRenderedFeatures(
          .point(probe),
          layerIds: <String>[massLayerId],
        );
        if (hits.isEmpty) continue;
        if (_massStyle == PdlMassStyle.traces) return hits.first.properties;
        return mostRidden(hits.map((RenderedFeature hit) => hit.properties));
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  /// Des parcours superposés d'une tuile de chaleur, le plus roulé.
  @visibleForTesting
  static Map<String, Object?> mostRidden(
    Iterable<Map<String, Object?>> routes,
  ) => routes.reduce(
    (Map<String, Object?> a, Map<String, Object?> b) =>
        _ridesOf(b) > _ridesOf(a) ? b : a,
  );

  static num _ridesOf(Map<String, Object?> properties) =>
      switch (properties[PdlMassTiles.ridesProperty]) {
        final num rides => rides,
        _ => 0,
      };

  static List<Offset> _probesAround(Offset point, double tolerance) => <Offset>[
    point,
    point.translate(-tolerance, 0),
    point.translate(tolerance, 0),
    point.translate(0, -tolerance),
    point.translate(0, tolerance),
  ];

  /// Change le tracé sélectionné.
  ///
  /// **Ne reconstruit pas les couches** : le trait est piloté par une
  /// expression `case` sur la propriété `sel` de l'entité, et il suffit donc de
  /// repousser la source (un seul `updateGeoJsonData`). Seul l'ordre de
  /// dessin impose de toucher une couche — celle du tracé nouvellement
  /// sélectionné repasse au-dessus par `style.layers.move`, MapLibre n'ayant
  /// pas de `zIndex` sur les lignes.
  Future<void> select(String? trackId) async {
    if (_selectedId == trackId) return;
    _selectedId = trackId;
    notifyListeners();

    // Une pose en cours retire et rajoute la source : pousser dedans entre les
    // deux lèverait. La pose finira de toute façon sur la sélection à jour.
    await _applying;
    final StyleController? style = _style;
    // Pas de couche de tracé posée, pas de source à mettre à jour.
    if (style == null || _drawnLayers.isEmpty) return;
    await _safe(
      () => style.sources.updateGeoJsonData(_sourceId, .text(_tracksGeoJson())),
    );
    if (trackId != null) await _raise(trackId);
  }

  /// Déplace le marqueur de réticule, ou l'efface avec `null`.
  ///
  /// La couche et sa source sont posées **une fois** au chargement du style,
  /// vides ; ce déplacement n'est qu'un `updateGeoJsonData`. Ajouter et
  /// retirer une couche à chaque frame de glissement ferait scintiller la
  /// carte et fuiterait des couches (§1.3.1).
  Future<void> setCursor(PdlMapPoint? point) async {
    if (_cursor == point) return;
    _cursor = point;
    await _applying;
    final StyleController? style = _style;
    if (style == null) return;
    await _safe(
      () => style.sources.updateGeoJsonData(
        _cursorSourceId,
        .text(_cursorGeoJson()),
      ),
    );
  }

  PdlMapPoint? get cursor => _cursor;

  String _cursorGeoJson() {
    final PdlMapPoint? p = _cursor;
    return jsonEncode(<String, Object?>{
      'type': 'FeatureCollection',
      'features': <Map<String, Object?>>[
        if (p != null)
          <String, Object?>{
            'type': 'Feature',
            'properties': <String, Object?>{},
            'geometry': <String, Object?>{
              'type': 'Point',
              'coordinates': <double>[p.lon, p.lat],
            },
          },
      ],
    });
  }

  /// Les identifiants de **tous** les tracés sous [screenPoint] (le plus haut
  /// d'abord, sans doublon) : un liseré de montée est sous le tracé, que
  /// [trackIdAt] rend avant lui.
  Future<List<String>> trackIdsAt(
    Offset screenPoint, {
    double tolerance = 12,
  }) async {
    final MapController? m = _map;
    if (m == null) return const <String>[];
    final List<String> ids = <String>[];
    for (final Offset probe in _probesAround(screenPoint, tolerance)) {
      late final List<RenderedFeature> hits;
      try {
        hits = await m.queryRenderedFeatures(.point(probe));
      } catch (_) {
        return ids;
      }
      for (final RenderedFeature hit in hits) {
        final String? layerId = hit.layerId;
        if (layerId == null) continue;
        final String? id = trackIdOfLayer(layerId);
        if (id != null && !ids.contains(id)) ids.add(id);
      }
    }
    return ids;
  }

  /// L'identifiant du tracé sous [screenPoint], ou `null`.
  ///
  /// Interroge une petite croix de points autour du doigt : un trait de 5 px
  /// logiques est presque impossible à toucher au pixel près, et
  /// `queryRenderedFeatures` n'offre pas de tolérance.
  Future<String?> trackIdAt(Offset screenPoint, {double tolerance = 12}) async {
    final MapController? m = _map;
    if (m == null) return null;
    for (final Offset probe in _probesAround(screenPoint, tolerance)) {
      late final List<RenderedFeature> hits;
      try {
        hits = await m.queryRenderedFeatures(.point(probe));
      } catch (_) {
        return null;
      }
      for (final RenderedFeature hit in hits) {
        final String? layerId = hit.layerId;
        if (layerId == null) continue;
        final String? id = trackIdOfLayer(layerId);
        if (id != null) return id;
      }
    }
    return null;
  }

  @visibleForTesting
  String? trackIdOfLayer(String layerId) {
    final String prefix = '$layerPrefix-';
    if (!layerId.startsWith(prefix)) return null;
    String candidate = layerId.substring(prefix.length);
    // Le liseré et le tireté d'un tracé sont des couches à part.
    for (final String suffix in _layerSuffixes) {
      if (candidate.endsWith(suffix)) {
        final String bare = candidate.substring(
          0,
          candidate.length - suffix.length,
        );
        if (_tracks.any((PdlMapTrack t) => t.id == bare)) {
          candidate = bare;
          break;
        }
      }
    }
    return _tracks.any((PdlMapTrack t) => t.id == candidate) ? candidate : null;
  }

  static const List<String> _layerSuffixes = <String>['-casing', '-dash'];

  /// Largeur du monde entier, en pixels logiques, au zoom 0.
  ///
  /// 512 est la convention de MapLibre GL ; certaines vues natives comptent en
  /// tuiles de 256, et s'y tromper coûte pile un niveau de zoom. On ne devine
  /// donc pas : [calibrate] la **mesure** sur la carte réelle, une fois.
  double _worldPixelsAtZoom0 = 512;

  double get worldPixelsAtZoom0 => _worldPixelsAtZoom0;

  /// Déduit [worldPixelsAtZoom0] de l'état courant de la carte.
  ///
  /// La largeur visible en longitude, le zoom courant et la largeur de la vue
  /// suffisent : `largeurVue = mondePixels · 2^zoom · fractionDeMondeVisible`.
  /// À appeler quand la carte a rendu au moins une image — avant, la région
  /// visible ne veut rien dire. Sans effet si la lecture échoue : la valeur
  /// précédente reste en place.
  void calibrate(Size viewSize) {
    final MapController? m = _map;
    if (m == null || viewSize.width <= 0) return;
    try {
      final CameraPosition camera = m.getCamera();
      final GeoBox visible = m.getVisibleBounds();
      final double spanLon = (visible.east - visible.west).abs();
      if (spanLon <= 0 || spanLon >= 360) return;
      final double world =
          viewSize.width / ((spanLon / 360) * math.pow(2, camera.zoom));
      // Une mesure aberrante (vue pivotée, lecture pendant une transition) ne
      // doit pas empoisonner tous les cadrages suivants.
      if (world.isFinite && world >= 64 && world <= 4096) {
        _worldPixelsAtZoom0 = world;
      }
    } catch (_) {
      // La vue native n'est pas lisible : on garde la valeur en place.
    }
  }

  /// Place la caméra pour montrer [box] dans une vue de [viewSize], en lui
  /// réservant [padding]. Rend `false` si le cadrage n'a pas pu être calculé.
  ///
  /// Remplaçait `fitBounds` de `maplibre` 0.3, qui déléguait le calcul à la vue native
  /// et l'exécute sans erreur *ni effet* quand celle-ci n'a pas encore sa
  /// taille — et qui, sur iOS, anime toujours (`animated: true` en dur).
  /// Ici le calcul est fait ici ([pdlCameraForBox]) à partir d'une taille que
  /// Flutter connaît, et `moveCamera` s'y rend sans animation.
  Future<bool> fitBox(
    PdlMapBox box, {
    required Size viewSize,
    EdgeInsets padding = const EdgeInsets.all(50),
  }) async {
    final MapController? m = _map;
    if (m == null) return false;
    final PdlMapCamera? camera = pdlCameraForBox(
      // Une boîte dégénérée ferait plonger la caméra au zoom maximal.
      box.expandedToMinSpan(),
      size: viewSize,
      padding: padding,
      worldPixelsAtZoom0: _worldPixelsAtZoom0,
    );
    if (camera == null) return false;
    await m.moveCamera(
      .position(
        center: Geographic(lon: camera.lon, lat: camera.lat),
        zoom: camera.zoom,
        // Le centre calculé tient déjà compte de la marge, et la caméra garde
        // le `focus` du dernier mouvement (un point montré au-dessus d'une
        // feuille) tant qu'on ne le remet pas au milieu.
        focus: Alignment.center,
      ),
    );
    return true;
  }

  // ── Pose des couches ──────────────────────────────────────────────────

  /// Repose toutes les couches. **Sérialisé** : `PdlMap` appelle
  /// [setContent] sans l'attendre à chaque mise à jour du widget, et deux
  /// poses entrelacées (l'une retire la source pendant que l'autre la
  /// rajoute) finissaient sur « A Source with the id … already exists »
  /// (`docs/LEDGER_*.md MOB-35`). Une demande qui arrive pendant une pose en
  /// relance une seule autre à la fin, sur l'état le plus récent ; toutes les
  /// demandes de l'intervalle se fondent en elle.
  Future<void> _applyAll() {
    _applyRequested = true;
    return _applying ??= _drainApplies();
  }

  Future<void> _drainApplies() async {
    try {
      while (_applyRequested) {
        _applyRequested = false;
        await _applyOnce();
      }
    } finally {
      // Remis à null ici, dans la même boucle d'événements que la dernière
      // vérification de [_applyRequested] : une demande arrivée après repart
      // sur une pose neuve au lieu d'attendre celle qui s'achève.
      _applying = null;
    }
  }

  Future<void> _applyOnce() async {
    final StyleController? style = _style;
    if (style == null) return;

    // Une pose de noms encore en vol ne doit plus rien ajouter
    _labelsRun++;

    await _addHillshadeLayer(style);
    await _addContourLayers(style);

    await _safe(() => style.layers.remove(_pointsSourceId));
    // Les couches des points de parcours avant leurs sources : une source
    // encore employée ne se retire pas.
    await _safe(() => style.layers.remove(_waypointHaloLayerId));
    await _safe(() => style.layers.remove(_waypointIconLayerId));
    await _safe(() => style.layers.remove(_waypointLabelLayerId));

    // La masse au sommet du fond, sous tout le reste : c'est un
    // fond, et le tracé sélectionné comme les marqueurs doivent rester lisibles
    // par-dessus.
    await _applyMassLayer(style);

    // Une **seule** source pour tous les tracés (§1.0.3-7) ; c'est le
    // `layerId` qui porte l'identité, chaque couche étant filtrée sur son
    // `trackId`.
    for (final String id in List<String>.of(_drawnLayers)) {
      await _safe(() => style.layers.remove(id));
    }
    _drawnLayers.clear();
    await _safe(() => style.layers.remove(_arrowsLayerId));
    await _safe(() => style.sources.remove(_arrowsSourceId));
    await _safe(() => style.sources.remove(_sourceId));
    if (_tracks.isNotEmpty) {
      await style.sources.add(
        GeoJsonSource.data(id: _sourceId, data: .text(_tracksGeoJson())),
      );
      // Retrait puis tracés, puis sélectionné, puis portion modifiée : c'est
      // l'ordre de dessin qui fait le premier plan.
      for (final PdlMapTrack track in _drawOrder) {
        await _addTrackLayers(style, track);
      }
      await _addArrowLayer(style);
    }

    await _addPointLayers(style);
    await _addWaypointLayers(style);
    await _addCursorLayer(style);
    unawaited(waypointLabels = _addWaypointLabels(style));
  }

  /// Pose — ou retire — l'ombrage du relief, **avant tout le reste**.
  ///
  /// Elle se pose sous l'ancre servie par le fond ([PdlHillshade.belowLayerId]),
  /// sinon sous la première couche qui n'est pas un aplat : noms, routes, eau et
  /// courbes restent lisibles (BRAND-12). Les tracés, les marqueurs et le
  /// réticule, reposés ensuite, restent toujours au-dessus.
  ///
  /// La source est un `RasterDemSource` construit sur l'URL du TileJSON, avec
  /// l'encodage que ce document déclare ([PdlHillshade.encoding]), mais **sans
  /// plage de zoom** : c'est le TileJSON qui la fixe. Conséquence à connaître :
  /// si le document ne déclare pas de `maxzoom`, l'ombrage peut disparaître
  /// au-delà du zoom natif du fournisseur, là où le web le prolonge en le
  /// déclarant lui-même.
  ///
  /// `hillshade-method` n'est pas envoyé, comme avant `maplibre` 0.4 dont les
  /// SDK natifs l'ignoraient : le relief garde le rendu qu'on lui connaît.
  Future<void> _addHillshadeLayer(StyleController style) async {
    await _safe(() => style.layers.remove('$_hillshadeSourceId-layer'));
    await _safe(() => style.sources.remove(_hillshadeSourceId));
    final PdlHillshade? hillshade = _hillshade;
    if (hillshade == null) return;
    await _safe(
      () => style.sources.add(
        RasterDemSource.url(
          id: _hillshadeSourceId,
          url: hillshade.url,
          encoding: switch (hillshade.encoding) {
            PdlDemEncoding.terrarium => const RasterDemTerrariumEncoding(),
            PdlDemEncoding.mapbox => const RasterDemMapboxEncoding(),
          },
        ),
      ),
    );
    final String? below = hillshadeBelowLayerId(
      <({String id, String type})>[
        for (final StyleLayer l in style.layers) (id: l.id, type: l.type),
      ],
      anchor: hillshade.belowLayerId,
      selfId: '$_hillshadeSourceId-layer',
    );
    await _safe(
      () => style.layers.add(
        HillshadeStyleLayer(
          id: '$_hillshadeSourceId-layer',
          sourceId: _hillshadeSourceId,
          exaggeration: .literal(hillshade.exaggeration),
          shadowColor: _singleColor(hillshade.shadowColor),
          highlightColor: _singleColor(hillshade.highlightColor),
        ),
        belowLayerId: below,
      ),
    );
  }

  /// Pose — ou retire — les courbes de niveau, au-dessus de l'ombrage et sous
  /// les noms du fond ([contoursBelowLayerId]) : les tracés, posés ensuite au
  /// sommet, restent au-dessus.
  Future<void> _addContourLayers(StyleController style) async {
    final String lineId = '$_contoursSourceId-line';
    final String labelId = '$_contoursSourceId-label';
    await _safe(() => style.layers.remove(labelId));
    await _safe(() => style.layers.remove(lineId));
    await _safe(() => style.sources.remove(_contoursSourceId));
    final PdlContours? contours = _contours;
    if (contours == null) return;
    final String ownPrefix = '$layerPrefix-';
    final String? below = contoursBelowLayerId(
      style.layers,
      ownPrefix: ownPrefix,
    );
    final List<String>? font = pdlContourLabelFont(
      style.layers,
      ownPrefix: ownPrefix,
    );
    await _safe(
      () => style.sources.add(
        PdlContourTiles.source(_contoursSourceId, contours),
      ),
    );
    await _safe(
      () => style.layers.add(
        PdlContourTiles.lineLayer(
          id: lineId,
          sourceId: _contoursSourceId,
          contours: contours,
        ),
        belowLayerId: below,
      ),
    );
    if (font == null) return;
    await _safe(
      () => style.layers.add(
        PdlContourTiles.labelLayer(
          id: labelId,
          sourceId: _contoursSourceId,
          contours: contours,
          font: font,
        ),
        belowLayerId: below,
      ),
    );
  }

  /// Une couleur seule, et non la liste de l'éclairage multiple que la
  /// spécification permet : la forme que tout moteur lit.
  static Expression<List<Color>> _singleColor(Color color) =>
      Expression<Color>.literal(color).cast<List<Color>>();

  /// Pose — ou retire — la couche de tuiles vectorielles de masse.
  Future<void> _applyMassLayer(StyleController style) async {
    await _safe(() => style.layers.remove('$massLayerId-casing'));
    await _safe(() => style.layers.remove(massLayerId));
    await _safe(() => style.sources.remove(_massSourceId));
    // Lus ensemble : un changement pendant la pose en redemande une.
    final String? template = _massTileUrl;
    final bool heat = _massStyle == PdlMassStyle.heat;
    if (template == null) return;
    // Un fond qui ne se pose pas ne doit pas emporter le reste de la pile :
    // tracés, marqueurs et réticule viennent après (feedback #8).
    try {
      await style.sources.add(
        PdlMassTiles.source(id: _massSourceId, tileUrlTemplate: template),
      );
      await style.layers.add(
        heat
            ? PdlMassTiles.heatCasingLayer(
                id: '$massLayerId-casing',
                sourceId: _massSourceId,
                palette: _palette,
              )
            : PdlMassTiles.casingLayer(
                id: '$massLayerId-casing',
                sourceId: _massSourceId,
                color: _palette.casing,
              ),
      );
      await style.layers.add(
        heat
            ? PdlMassTiles.heatLayer(
                id: massLayerId,
                sourceId: _massSourceId,
                palette: _palette,
              )
            : PdlMassTiles.layer(
                id: massLayerId,
                sourceId: _massSourceId,
                color: _palette.trackMass,
              ),
      );
    } catch (error) {
      PdlMap.reportFailure('Mass layer not drawn: $error');
    }
  }

  /// Pose la couche du réticule, **vide**, une fois pour toutes.
  ///
  /// Elle est ajoutée en dernier pour rester au-dessus des tracés et des
  /// marqueurs. Son contenu ne bouge ensuite que par [setCursor].
  Future<void> _addCursorLayer(StyleController style) async {
    await _safe(() => style.layers.remove('$_cursorSourceId-dot'));
    await _safe(() => style.sources.remove(_cursorSourceId));
    await style.sources.add(
      GeoJsonSource.data(id: _cursorSourceId, data: .text(_cursorGeoJson())),
    );
    await style.layers.add(
      CircleStyleLayer(
        id: '$_cursorSourceId-dot',
        sourceId: _cursorSourceId,
        radius: const .literal(7),
        color: .literal(_cursorColor),
        strokeWidth: const .literal(3),
        strokeColor: .literal(_pointStroke),
      ),
    );
  }

  PdlMapTrack? get _selectedTrack {
    for (final PdlMapTrack t in _tracks) {
      if (t.id == _selectedId) return t;
    }
    return null;
  }

  /// Les tracés dans leur ordre de dessin : `muted` et `ghost`, puis `track`,
  /// puis le sélectionné, puis `changed`. MapLibre n'a pas de `zIndex`.
  List<PdlMapTrack> get _drawOrder => <PdlMapTrack>[
    for (int rank = 0; rank <= 4; rank++)
      for (final PdlMapTrack t in _tracks)
        if (_drawRank(t) == rank) t,
  ];

  /// Les identifiants des tracés dans l'ordre où ils sont dessinés, le
  /// dernier au-dessus.
  @visibleForTesting
  List<String> get drawOrderIds => <String>[
    for (final PdlMapTrack t in _drawOrder) t.id,
  ];

  int _drawRank(PdlMapTrack t) => switch (t.stroke) {
    PdlTrackStroke.climb || PdlTrackStroke.climbSelected => 0,
    PdlTrackStroke.muted || PdlTrackStroke.ghost => 1,
    PdlTrackStroke.track => t.id == _selectedId ? 3 : 2,
    PdlTrackStroke.changed => 4,
  };

  static MapStrokeSpec _specOf(PdlTrackStroke stroke) => switch (stroke) {
    PdlTrackStroke.track => MapStroke.track,
    PdlTrackStroke.muted => MapStroke.trackMuted,
    PdlTrackStroke.changed => MapStroke.trackChanged,
    PdlTrackStroke.ghost => MapStroke.trackGhost,
    PdlTrackStroke.climb => MapStroke.climb,
    PdlTrackStroke.climbSelected => MapStroke.climbSelected,
  };

  /// Le liseré, le trait et, pour un tracé tireté, le tireté : trois couches
  /// d'une même source, dans cet ordre.
  String _casingLayerId(PdlMapTrack t) => '$layerPrefix-${t.id}-casing';
  String _lineLayerId(PdlMapTrack t) => '$layerPrefix-${t.id}';
  String _dashLayerId(PdlMapTrack t) => '$layerPrefix-${t.id}-dash';

  /// La largeur d'un trait : celle du rôle. Seul le rôle `track` s'élargit à la
  /// sélection, et seulement quand la carte porte plusieurs tracés — la
  /// sélection implicite d'un tracé seul ne l'élargit pas.
  Expression<num> _widthOf(PdlMapTrack t, {required bool casing}) {
    final MapStrokeSpec spec = _specOf(t.stroke);
    double of(MapStrokeSpec s) => casing ? s.width + 2 * s.casing : s.width;
    if (t.stroke != PdlTrackStroke.track ||
        _tracks
                .where((PdlMapTrack x) => x.stroke == PdlTrackStroke.track)
                .length <
            2) {
      return Expression.literal(of(spec));
    }
    return _whenSelected(of(MapStroke.trackSelected), of(spec));
  }

  Future<void> _addTrackLayers(StyleController style, PdlMapTrack track) async {
    final Expression<bool> trackFilter = Expression.equal(
      Expression.get('trackId'),
      Expression.literal(track.id),
    );
    final bool hasDashes = track.hasDashes;
    // Le liseré est **plein**, tireté ou non : les vides du trait laissent voir
    // le liseré, et le tracé reste continu.
    await style.layers.add(
      LineStyleLayer(
        id: _casingLayerId(track),
        sourceId: _sourceId,
        filter: trackFilter,
        cap: const .literal(LineCap.round),
        join: const .literal(LineJoin.round),
        color: .literal(_palette.casing),
        width: _widthOf(track, casing: true),
      ),
    );
    _drawnLayers.add(_casingLayerId(track));
    await style.layers.add(
      LineStyleLayer(
        id: _lineLayerId(track),
        sourceId: _sourceId,
        filter: hasDashes
            ? Expression.all(<Expression<bool>>[
                trackFilter,
                Expression.notEqual(
                  Expression.get('dash'),
                  const Expression.literal(1),
                ),
              ])
            : trackFilter,
        cap: const .literal(LineCap.round),
        join: const .literal(LineJoin.round),
        // Lue sur l'entité, jamais figée sur la couche : c'est ce qui permet
        // à un tracé colorisé par pente de tenir sur **une** couche.
        color: Expression.get('color').cast<Color>(),
        width: _widthOf(track, casing: false),
      ),
    );
    _drawnLayers.add(_lineLayerId(track));
    if (!hasDashes) return;
    // Un tireté par segment dit un revêtement : plus serré que celui d'un tracé.
    final (double, double) dash = track.isWhollyDashed
        ? _specOf(track.stroke).dash ?? MapStroke.trackMuted.dash!
        : MapStroke.surfaceDash;
    await style.layers.add(
      LineStyleLayer(
        id: _dashLayerId(track),
        sourceId: _sourceId,
        filter: Expression.all(<Expression<bool>>[
          trackFilter,
          Expression.equal(Expression.get('dash'), const Expression.literal(1)),
        ]),
        cap: const .literal(LineCap.butt),
        join: const .literal(LineJoin.round),
        color: Expression.get('color').cast<Color>(),
        width: _widthOf(track, casing: false),
        dasharray: Expression<List<num>>.literal(<num>[dash.$1, dash.$2]),
      ),
    );
    _drawnLayers.add(_dashLayerId(track));
  }

  /// [selected] pour une entité dont `sel` vaut 1, [other] sinon.
  static Expression<num> _whenSelected(num selected, num other) =>
      Expression.select<num>(<(Expression<bool>, Expression<num>)>[
        (
          Expression.equal(Expression.get('sel'), const Expression.literal(1)),
          Expression.literal(selected),
        ),
      ], fallback: Expression.literal(other));

  Future<void> _raise(String trackId) async {
    final StyleController? style = _style;
    if (style == null) return;
    final PdlMapTrack? track = _selectedTrack;
    if (track == null || track.id != trackId) return;
    // Seul un tracé ordinaire monte : `changed` est déjà au-dessus de tout.
    if (track.stroke != PdlTrackStroke.track) return;
    final List<String> own = <String>[
      for (final String id in <String>[
        _casingLayerId(track),
        _lineLayerId(track),
        _dashLayerId(track),
      ])
        if (_drawnLayers.contains(id)) id,
    ];
    if (own.isEmpty) return;
    // Sous la portion modifiée s'il y en a une, sinon sous les chevrons : le
    // tracé repassé au premier plan ne doit pas recouvrir ses propres flèches.
    String? below;
    for (final PdlMapTrack t in _tracks) {
      if (t.stroke == PdlTrackStroke.changed &&
          _drawnLayers.contains(_casingLayerId(t))) {
        below = _casingLayerId(t);
        break;
      }
    }
    if (below == null && style.layers[_arrowsLayerId] != null) {
      below = _arrowsLayerId;
    }
    try {
      // Tous les ordres partent d'un coup : aucune autre pose ne s'intercale
      // entre deux couches d'un même tracé.
      await Future.wait(<Future<void>>[
        for (final String id in own) style.layers.move(id, belowLayerId: below),
      ]);
    } catch (_) {
      // La couche n'est plus dans le style : la prochaine pose la remettra.
      return;
    }
    _drawnLayers.removeWhere(own.contains);
    final int at = below == null ? -1 : _drawnLayers.indexOf(below);
    if (at < 0) {
      _drawnLayers.addAll(own);
    } else {
      _drawnLayers.insertAll(at, own);
    }
  }

  /// Pose les chevrons du sens de parcours, au-dessus de tous les tracés.
  ///
  /// Sur une source **à part**, une entité par ligne entière : un tracé
  /// colorisé par pente est découpé en tronçons de quelques mètres, et un
  /// placement `line` sur ces tronçons poserait les chevrons au hasard des
  /// coupures — le site fait de même (`RouteTrackMap`, ledger `WEB-49`). Le
  /// sens est celui des coordonnées, donc de l'ordre des points du GPX.
  ///
  /// Un échec n'emporte pas le reste de la pile : la carte reste lisible sans
  /// flèches.
  Future<void> _addArrowLayer(StyleController style) async {
    try {
      final Uint8List? png = await _arrowPng();
      if (png == null) return;
      // Un changement de fond de carte remplace le style, et ses images avec :
      // l'image est donc reposée à chaque pose.
      await style.addImage(pdlRouteArrowImageId, png);
      await style.sources.add(
        GeoJsonSource.data(id: _arrowsSourceId, data: .text(_arrowsGeoJson())),
      );
      await style.layers.add(
        pdlRouteArrowLayer(id: _arrowsLayerId, sourceId: _arrowsSourceId),
      );
    } catch (error) {
      PdlMap.reportFailure('Route arrows not drawn: $error');
    }
  }

  /// Mémorisé par `pdlRouteArrowPng` pour toute l'app, une fois vérifié : pas
  /// de cache ici, qui garderait un rendu raté (voir sa documentation).
  Future<Uint8List?> _arrowPng() =>
      pdlRouteArrowPng(fill: _arrowColor, rim: _arrowRimColor);

  String _arrowsGeoJson() => jsonEncode(<String, Object?>{
    'type': 'FeatureCollection',
    'features': <Map<String, Object?>>[
      for (final PdlMapTrack track in _tracks)
        // Un liseré de montée n'a pas de sens de marche : le tracé a les siens.
        if (track.stroke != PdlTrackStroke.climb &&
            track.stroke != PdlTrackStroke.climbSelected)
          for (final List<List<double>> line in track.lines)
            if (line.length >= 2)
              <String, Object?>{
                'type': 'Feature',
                'properties': <String, Object?>{'trackId': track.id},
                'geometry': <String, Object?>{
                  'type': 'LineString',
                  'coordinates': <List<double>>[
                    for (final List<double> c in line) <double>[c[0], c[1]],
                  ],
                },
              },
    ],
  });

  Future<void> _addPointLayers(StyleController style) async {
    final List<Map<String, Object?>> features = <Map<String, Object?>>[];
    if (_start != null) {
      features.add(_pointFeature(_start!, 'start'));
    }
    if (_end != null) {
      features.add(_pointFeature(_end!, 'end'));
    }
    await _safe(() => style.sources.remove(_pointsSourceId));
    if (features.isNotEmpty) {
      await style.sources.add(
        GeoJsonSource.data(
          id: _pointsSourceId,
          data: .json(<String, Object?>{
            'type': 'FeatureCollection',
            'features': features,
          }),
        ),
      );
      await style.layers.add(
        CircleStyleLayer(
          id: _pointsSourceId,
          sourceId: _pointsSourceId,
          radius: const .literal(_endpointRadius),
          color: Expression.get('color').cast<Color>(),
          strokeWidth: const .literal(_endpointStroke),
          strokeColor: Expression.get('stroke').cast<Color>(),
        ),
      );
    }
  }

  // ── Points de parcours (ledger MOB-84) ────────────────────────────────

  /// Pose les points de parcours : un halo (le point allumé), les pictogrammes,
  /// puis les noms.
  ///
  /// Les **images** (un pictogramme par type, un nom par texte) sont reposées à
  /// chaque pose, comme le chevron : un changement de fond de carte remplace le
  /// style, et ses images avec. Leurs PNG, eux, sont vérifiés et mémorisés pour
  /// toute l'app (`pdl_map_image.dart`). Un échec
  /// n'emporte pas le reste de la pile.
  Future<void> _addWaypointLayers(StyleController style) async {
    await _safe(() => style.sources.remove(_waypointsSourceId));
    await _safe(() => style.sources.remove(_waypointFocusSourceId));
    if (_waypoints.isEmpty) return;
    try {
      final Set<String> placed = <String>{};
      for (final PdlMapWaypoint w in _waypoints) {
        if (!placed.add(pdlWaypointIconImageId(w.iconId))) continue;
        final Uint8List? png = await _iconPng(w);
        if (png != null) {
          await style.addImage(pdlWaypointIconImageId(w.iconId), png);
        }
      }
      await style.sources.add(
        GeoJsonSource.data(
          id: _waypointsSourceId,
          data: .text(_waypointsGeoJson()),
        ),
      );
      // Posée même vide, comme le réticule : le halo ne fait ensuite que
      // pousser sa source.
      await style.sources.add(
        GeoJsonSource.data(
          id: _waypointFocusSourceId,
          data: .text(_focusGeoJson()),
        ),
      );
      await style.layers.add(
        CircleStyleLayer(
          id: _waypointHaloLayerId,
          sourceId: _waypointFocusSourceId,
          radius: const .literal(17),
          color: .literal(_cursorColor),
          opacity: const .literal(0.35),
          strokeWidth: const .literal(2),
          strokeColor: .literal(_waypointRingColor),
        ),
      );
      await style.layers.add(
        pdlWaypointIconLayer(
          id: _waypointIconLayerId,
          sourceId: _waypointsSourceId,
        ),
      );
    } catch (error) {
      PdlMap.reportFailure('Waypoints not drawn: $error');
    }
  }

  /// Le rang de la pose en cours des noms : une pose plus récente arrête
  /// l'ancienne.
  int _labelsRun = 0;

  /// La dernière pose des noms, que rien n'attend hors des tests.
  @visibleForTesting
  Future<void> waypointLabels = Future<void>.value();

  /// Les noms dessinés de front.
  static const int _labelBatch = 24;

  /// Pose les noms des points, **sans que la carte les attende** : une image
  /// par nom, et 500 points prenaient plus d'une minute pendant laquelle la
  /// carte n'était pas cadrée (docs/LEDGER_*.md MOB-86). Leur couche vient une
  /// fois toutes les images là, sous le réticule.
  Future<void> _addWaypointLabels(StyleController style) async {
    final int run = ++_labelsRun;
    bool stale() => _disposed || run != _labelsRun || _style != style;
    final List<String> texts = <String>{
      for (final PdlMapWaypoint w in _waypoints)
        if (w.label case final String text when text.isNotEmpty) text,
    }.toList();
    if (texts.isEmpty) return;
    try {
      for (int i = 0; i < texts.length; i += _labelBatch) {
        final List<String> batch = texts.skip(i).take(_labelBatch).toList();
        final List<Uint8List?> pngs = await Future.wait(batch.map(_labelPng));
        for (final (int k, Uint8List? png) in pngs.indexed) {
          if (stale()) return;
          if (png != null) {
            await style.addImage(pdlWaypointLabelImageId(batch[k]), png);
          }
        }
      }
      if (stale()) return;
      await style.layers.add(
        pdlWaypointLabelLayer(
          id: _waypointLabelLayerId,
          sourceId: _waypointsSourceId,
        ),
        belowLayerId: '$_cursorSourceId-dot',
      );
    } catch (error) {
      PdlMap.reportFailure('Waypoint names not drawn: $error');
    }
  }

  // Mémorisés par `pdlCheckedMapPng` pour toute l'app, une fois vérifiés :
  // pas de cache ici, qui garderait un rendu raté (voir `pdl_map_image.dart`).
  Future<Uint8List?> _iconPng(PdlMapWaypoint w) =>
      pdlWaypointIconPng(w.mark, ring: _waypointRingColor);

  Future<Uint8List?> _labelPng(String text) => pdlWaypointLabelPng(
    text,
    style: _labelStyle,
    background: _labelBackground,
    foreground: _labelForeground,
  );

  /// Une entité par point. Aucun filtre sur la valeur des coordonnées : un
  /// point à `[0, 45]` ou `[3, 0]` est un point (ledger `WEB-108`).
  String _waypointsGeoJson() => jsonEncode(<String, Object?>{
    'type': 'FeatureCollection',
    'features': <Map<String, Object?>>[
      for (final PdlMapWaypoint w in _waypoints)
        <String, Object?>{
          'type': 'Feature',
          'properties': <String, Object?>{
            'key': w.key,
            'icon': pdlWaypointIconImageId(w.iconId),
            'label': (w.label == null || w.label!.isEmpty)
                ? ''
                : pdlWaypointLabelImageId(w.label!),
            'priority': w.priority,
          },
          'geometry': <String, Object?>{
            'type': 'Point',
            'coordinates': <double>[w.lon, w.lat],
          },
        },
    ],
  });

  PdlMapWaypoint? _waypointByKey(String? key) {
    if (key == null) return null;
    for (final PdlMapWaypoint w in _waypoints) {
      if (w.key == key) return w;
    }
    return null;
  }

  String _focusGeoJson() {
    final PdlMapWaypoint? w = _waypointByKey(_focusKey);
    return jsonEncode(<String, Object?>{
      'type': 'FeatureCollection',
      'features': <Map<String, Object?>>[
        if (w != null)
          <String, Object?>{
            'type': 'Feature',
            'properties': <String, Object?>{},
            'geometry': <String, Object?>{
              'type': 'Point',
              'coordinates': <double>[w.lon, w.lat],
            },
          },
      ],
    });
  }

  /// Allume un point (halo), ou éteint avec `null`. Un `updateGeoJsonData`,
  /// sans repose complète.
  Future<void> setWaypointFocus(String? key) async {
    if (_focusKey == key) return;
    _focusKey = key;
    await _applying;
    final StyleController? style = _style;
    if (style == null || _waypoints.isEmpty) return;
    await _safe(
      () => style.sources.updateGeoJsonData(
        _waypointFocusSourceId,
        .text(_focusGeoJson()),
      ),
    );
  }

  /// La clé du point sous [screenPoint], ou `null`. En cas de recouvrement, le
  /// plus prioritaire (celui qu'on voit au-dessus).
  Future<String?> waypointKeyAt(
    Offset screenPoint, {
    double extent = PdlMetrics.tapTarget,
  }) async {
    final MapController? m = _map;
    if (m == null || _waypoints.isEmpty) return null;
    try {
      final List<RenderedFeature> hits = await m.queryRenderedFeatures(
        .rect(
          Rect.fromCenter(center: screenPoint, width: extent, height: extent),
        ),
        layerIds: <String>[_waypointIconLayerId],
      );
      String? best;
      int bestPriority = -1;
      for (final RenderedFeature f in hits) {
        final Object? key = f.properties['key'];
        if (key is! String) continue;
        // Un entier peut revenir en double selon la plateforme.
        final int priority = (f.properties['priority'] as num?)?.toInt() ?? 0;
        if (priority > bestPriority) {
          best = key;
          bestPriority = priority;
        }
      }
      return best;
    } catch (_) {
      return null;
    }
  }

  /// Amène la caméra sur un point. Avec [onlyIfHidden], rien ne bouge tant que
  /// le point est dans la région visible.
  Future<void> revealWaypoint(
    String key, {
    required bool onlyIfHidden,
    Alignment focus = Alignment.center,
    bool animate = true,
  }) async {
    final MapController? m = _map;
    final PdlMapWaypoint? w = _waypointByKey(key);
    if (m == null || w == null) return;
    if (onlyIfHidden) {
      final PdlMapBox? visible = visibleBox;
      if (visible != null &&
          !visible.isPoint &&
          visible.contains(
            PdlMapBox(
              minLon: w.lon,
              minLat: w.lat,
              maxLon: w.lon,
              maxLat: w.lat,
            ),
            slack: 0,
          )) {
        return;
      }
    }
    try {
      final double zoom = math.max(m.getCamera().zoom, 13);
      final Geographic center = Geographic(lon: w.lon, lat: w.lat);
      final CameraUpdate update = .position(
        center: center,
        zoom: zoom,
        focus: focus,
      );
      if (animate) {
        // `fly`, comme les SDK natifs sous 0.3 : 0.4 glisse par défaut.
        await m.animateCamera(
          update,
          animation: const .fly(duration: PdlMotion.mapFocus),
        );
      } else {
        await m.moveCamera(update);
      }
    } catch (error) {
      PdlMap.reportFailure('Waypoint not revealed: $error');
    }
  }

  /// Amène la caméra sur un point sans changer le zoom, centré dans la région
  /// que vise [focus] ([pdlFocusFor]) : une pastille touchée, au-dessus de la feuille qui
  /// s'ouvre (ledger `MOB-175`).
  Future<void> revealPoint(
    double lon,
    double lat, {
    Alignment focus = Alignment.center,
    bool animate = true,
  }) async {
    final MapController? m = _map;
    if (m == null) return;
    try {
      final CameraUpdate update = .position(
        center: Geographic(lon: lon, lat: lat),
        zoom: m.getCamera().zoom,
        focus: focus,
      );
      if (animate) {
        await m.animateCamera(
          update,
          animation: const .fly(duration: PdlMotion.mapFocus),
        );
      } else {
        await m.moveCamera(update);
      }
    } catch (error) {
      PdlMap.reportFailure('Point not revealed: $error');
    }
  }

  /// Repose toute la pile avec les couleurs courantes (changement de thème).
  Future<void> refreshMarkers() async {
    if (_style != null) await _applyAll();
  }

  /// Couleurs des marqueurs, injectées par [PdlMap] depuis `PdlColors`.
  Color _startColor = MapPalette.light.start;
  Color _endColor = MapPalette.light.end;
  Color _waypointRingColor = const Color(0xFFFFFFFF);
  Color _labelBackground = const Color(0xFFFFFFFF);
  Color _labelForeground = const Color(0xFF212529);
  TextStyle _labelStyle = const TextStyle(fontSize: 12);
  Color _pointStroke = MapPalette.light.casing;
  Color _cursorColor = MapPalette.light.cursor;
  Color _arrowColor = MapPalette.light.arrowFill;
  Color _arrowRimColor = MapPalette.light.arrowRim;

  /// Le ton du fond rendu : choisit le liseré et la masse. À appeler avant
  /// [setMarkerColors], puis [refreshMarkers] si une pile est déjà posée.
  void setTone(MapTone tone) {
    _palette = MapPalette.of(tone);
  }

  /// Injecte les couleurs de marqueur.
  ///
  /// `core/pdl` interdit les littéraux de couleur : les valeurs par défaut
  /// ci-dessus (`MapPalette.light`) ne sont qu'un filet avant le premier
  /// `build`, et [PdlMap] les remplace par la palette du ton du fond
  /// (`start`, `end`, `cursor`, `casing`, `arrowFill`, `arrowRim`) et, pour
  /// l'interface posée sur la carte, par les jetons du thème.
  void setMarkerColors({
    required Color start,
    required Color end,
    required Color waypointRing,
    required Color labelBackground,
    required Color labelText,
    required TextStyle labelStyle,
    required Color stroke,
    Color? cursor,
    Color? arrow,
    Color? arrowRim,
  }) {
    if (cursor != null) _cursorColor = cursor;
    if (arrow != null) _arrowColor = arrow;
    if (arrowRim != null) _arrowRimColor = arrowRim;
    _startColor = start;
    _endColor = end;
    _waypointRingColor = waypointRing;
    _labelBackground = labelBackground;
    _labelForeground = labelText;
    _labelStyle = labelStyle;
    _pointStroke = stroke;
  }

  Map<String, Object?> _pointFeature(PdlMapPoint p, String kind) =>
      <String, Object?>{
        'type': 'Feature',
        'properties': <String, Object?>{
          'kind': kind,
          'color': (kind == 'start' ? _startColor : _endColor).toHexString(),
          'stroke': _pointStroke.toHexString(),
        },
        'geometry': <String, Object?>{
          'type': 'Point',
          'coordinates': <double>[p.lon, p.lat],
        },
      };

  String _tracksGeoJson() {
    final List<Map<String, Object?>> features = <Map<String, Object?>>[];
    for (final PdlMapTrack track in _tracks) {
      // `sel` ne pilote que la largeur du rôle `track`.
      final bool selected = track.id == _selectedId;
      if (track.isSegmented) {
        _appendSegments(features, track, selected);
        continue;
      }
      for (final List<List<double>> line in track.lines) {
        if (line.length < 2) continue;
        features.add(<String, Object?>{
          'type': 'Feature',
          'properties': <String, Object?>{
            'trackId': track.id,
            'sel': selected ? 1 : 0,
            'dash': track.isWhollyDashed ? 1 : 0,
            'color': track.color.toHexString(),
          },
          'geometry': <String, Object?>{
            'type': 'LineString',
            // Les composantes au-delà de la latitude (altitude, cumul `M`) ne
            // servent à rien au rendu et pèsent lourd sur un long parcours :
            // on ne pousse que `[lon, lat]`.
            'coordinates': <List<double>>[
              for (final List<double> c in line) <double>[c[0], c[1]],
            ],
          },
        });
      }
    }
    return jsonEncode(<String, Object?>{
      'type': 'FeatureCollection',
      'features': features,
    });
  }

  /// Un segment = une entité, portant sa propre couleur.
  ///
  /// Les segments **consécutifs de même couleur sont fusionnés** : un parcours
  /// de 3 000 sommets produirait sinon 2 999 entités, là où une pente réelle
  /// n'a qu'une poignée de teintes distinctes par kilomètre. La fusion divise
  /// typiquement le nombre d'entités par dix sans changer un pixel.
  void _appendSegments(
    List<Map<String, Object?>> features,
    PdlMapTrack track,
    bool selected,
  ) {
    final List<Color> colors = track.segmentColors!;
    final List<bool>? dashes = track.dashedSegments;
    String colorOf(int index) =>
        (index < colors.length ? colors[index] : track.color).toHexString();
    // Un tronçon est tireté si tout le tracé l'est, ou s'il l'est lui-même.
    bool dashOf(int index) =>
        track.isWhollyDashed ||
        (dashes != null && index < dashes.length && dashes[index]);
    int segment = 0;

    for (final List<List<double>> line in track.lines) {
      if (line.length < 2) {
        segment += line.isEmpty ? 0 : line.length - 1;
        continue;
      }
      List<List<double>> run = <List<double>>[
        <double>[line[0][0], line[0][1]],
      ];
      String runColor = colorOf(segment);
      bool runDash = dashOf(segment);

      for (int i = 1; i < line.length; i++) {
        final int index = segment + i - 1;
        final String color = colorOf(index);
        final bool dash = dashOf(index);
        if (color != runColor || dash != runDash) {
          features.add(
            _segmentFeature(
              track.id,
              selected,
              runColor,
              runDash,
              List<List<double>>.of(run),
            ),
          );
          // Le nouveau tronçon repart du dernier sommet : sans ce
          // recouvrement, un trou d'un segment apparaîtrait à chaque
          // changement de teinte.
          run = <List<double>>[run.last];
          runColor = color;
          runDash = dash;
        }
        run.add(<double>[line[i][0], line[i][1]]);
      }
      if (run.length >= 2) {
        features.add(
          _segmentFeature(track.id, selected, runColor, runDash, run),
        );
      }
      segment += line.length - 1;
    }
  }

  Map<String, Object?> _segmentFeature(
    String trackId,
    bool selected,
    String color,
    bool dash,
    List<List<double>> coordinates,
  ) => <String, Object?>{
    'type': 'Feature',
    'properties': <String, Object?>{
      'trackId': trackId,
      'sel': selected ? 1 : 0,
      'dash': dash ? 1 : 0,
      'color': color,
    },
    'geometry': <String, Object?>{
      'type': 'LineString',
      'coordinates': coordinates,
    },
  };

  /// Avale l'échec d'un retrait : retirer une couche ou une source absente
  /// lève sur certaines plateformes, et c'est le cas normal au premier
  /// chargement.
  Future<void> _safe(Future<void> Function() action) async {
    try {
      await action();
    } catch (_) {
      // Sans effet : la couche n'existait pas.
    }
  }
}
