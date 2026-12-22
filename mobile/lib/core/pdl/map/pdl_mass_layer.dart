// ─────────────────────────────────────────────────────────────────────────────
// F-TE-9 — la couche de masse, et comment son blocage a été levé.
//
// **L'état antérieur, parce qu'il explique la forme de ce qui suit.** Les
// tuiles `/api/routes/tiles/{z}/{x}/{y}.mvt` s'authentifiaient par le cookie de
// session, que le mobile n'a pas : il porte un JWT injecté par
// `AuthInterceptor` sur **Dio**, et MapLibre ne passe pas par Dio — il va
// chercher ses tuiles par sa propre pile HTTP native, à laquelle aucun
// intercepteur Dart n'est branché, et le paquet n'expose ni `transformRequest`
// ni en-tête personnalisable. Les tuiles revenaient donc en 401. Le repli livré
// était un GeoJSON de proximité, plafonné à 120 tracés et payé d'un `N+1`
// d'appels de détail, contre 2 585 tracés côté web.
//
// **Ce qui a levé le blocage** : un jeton signé court, passé en paramètre de
// requête — `POST /api/tiles/token`, puis
// `/api/routes/tiles/{z}/{x}/{y}.mvt?t=<jeton>`. Le jeton est frappé par un
// appel Dio authentifié et renouvelé avant expiration ; il n'autorise que les
// tuiles, et rien d'autre (le backend le garantit par une liaison nommée
// JAX-RS, pas par convention — voir `TileTokenService`). Côté mobile, la chaîne
// est : `features/routes/data/tile_token_repository.dart` (le jeton) →
// `features/routes/data/route_tile_urls.dart` (l'URL) →
// `PdlMapController.setMassTiles` (la pose).
//
// **Ce fichier n'expose donc plus que les tuiles.** Le repli GeoJSON, son
// plafond et sa pilule de troncature ont été supprimés : les garder aurait
// signifié maintenir deux rendus de la même carte, dont un qu'on ne veut plus
// voir.
//
// **La sélection au tap** ne lit pas l'identifiant de couche : sur une source
// vectorielle tous les parcours vivent dans **une** couche. Elle passe par
// `PdlMapController.massFeatureAt`, bâti sur `queryRenderedFeatures`, qui rend
// les propriétés de l'entité — exactement ce que fait la carte web avec
// `event.features[0].properties`. Les propriétés disponibles sont celles du
// type `route_mvt_row` du backend : `slug`, `name`, `team_slug`, `distance`,
// `elevation_gain`. La tuile de chaleur (`route_heat_mvt_row`) ne porte que
// `slug`, `name` et `rides`.
// ─────────────────────────────────────────────────────────────────────────────

import 'package:maplibre/maplibre.dart';
import 'package:material_ui/material_ui.dart';

import '../../theme/map_colors.generated.dart';

/// Ce que dessine la masse : chaque parcours au même trait, ou, sur la tuile de
/// chaleur d'une équipe, à la couleur et à la largeur de ses sorties et voyages
/// (docs/LEDGER_*.md API-216).
enum PdlMassStyle { traces, heat }

/// Les tuiles vectorielles de parcours servies par le backend.
abstract final class PdlMassTiles {
  /// La couche que `ST_AsMVT` nomme côté backend.
  static const String sourceLayerId = 'routes';

  /// La couche de la tuile de chaleur.
  static const String heatSourceLayerId = 'heat';

  /// Le nombre de sorties et voyages ayant roulé le parcours, dans la tuile de
  /// chaleur.
  static const String ridesProperty = 'rides';

  /// La source.
  ///
  /// **`maxZoom` est obligatoire** : ne pas le régler produit une carte vide
  /// au-delà du zoom 2 (§1.3.2-2). 14 est le niveau maximal auquel le backend
  /// génère ses tuiles ; MapLibre sur-zoome celles-ci au-delà.
  ///
  /// Et `sourceLayer` se précise sur la **couche**, pas sur la source.
  ///
  /// Toutes les plateformes la posent telle quelle depuis `maplibre` 0.4. Sous
  /// 0.3, `maplibre_android` ne lisait que `VectorSource.url` et levait sur une
  /// source définie par `tiles` (feedback #8) : Android recevait l'URL d'un
  /// TileJSON écrit dans le cache de l'app, détour retiré avec le greffon.
  static VectorSource source({
    required String id,
    required String tileUrlTemplate,
  }) => VectorSource.tiles(
    id: id,
    tiles: <String>[tileUrlTemplate],
    minZoom: 0,
    maxZoom: 14,
    volatile: true,
  );

  /// La largeur de la masse à un zoom, sans le liseré : `massStops`.
  static Expression<num> _widths({double extra = 0}) =>
      Expression.interpolate<num>(
        const Interpolation.linear(),
        Expression.zoom(),
        <num, Expression<num>>{
          for (final (double zoom, double width) in MapStroke.massStops)
            zoom: Expression.literal(width + extra),
        },
      );

  /// La couche de tracés adossée à [source], au trait [color], opaque.
  static LineStyleLayer layer({
    required String id,
    required String sourceId,
    required Color color,
  }) => LineStyleLayer(
    id: id,
    sourceId: sourceId,
    sourceLayerId: sourceLayerId,
    cap: const .literal(LineCap.round),
    join: const .literal(LineJoin.round),
    color: .literal(color),
    width: _widths(),
  );

  /// Le liseré de la masse, **sous** [layer] : la même source, la largeur du
  /// trait plus `massCasing` de chaque côté.
  static LineStyleLayer casingLayer({
    required String id,
    required String sourceId,
    required Color color,
  }) => LineStyleLayer(
    id: id,
    sourceId: sourceId,
    sourceLayerId: sourceLayerId,
    cap: const .literal(LineCap.round),
    join: const .literal(LineJoin.round),
    color: .literal(color),
    width: _widths(extra: 2 * MapStroke.massCasing),
  );

  static Expression<num> _rides() => Expression.get(ridesProperty).cast<num>();

  /// La largeur de la chaleur : à chaque zoom, un pas égal par palier de la
  /// rampe, pour que largeur et couleur disent la même chose. Le zoom reste
  /// l'interpolation **extérieure**, la seule place que MapLibre lui permet.
  static Expression<num> _heatWidths({double extra = 0}) {
    // Les mêmes nombres de sorties dans les deux tons : le générateur le vérifie.
    final List<(int, Color)> stops = MapPalette.light.heatStops;
    return Expression.interpolate<num>(
      const Interpolation.linear(),
      Expression.zoom(),
      <num, Expression<num>>{
        for (final (double zoom, double min, double max) in MapStroke.heatStops)
          zoom: Expression.interpolate<num>(
            const Interpolation.linear(),
            _rides(),
            <num, Expression<num>>{
              for (int i = 0; i < stops.length; i++)
                stops[i].$1: Expression.literal(
                  min + (max - min) * i / (stops.length - 1) + extra,
                ),
            },
          ),
      },
    );
  }

  /// La chaleur d'une équipe, opaque : la rampe de [palette], les plus roulés
  /// au-dessus.
  static LineStyleLayer heatLayer({
    required String id,
    required String sourceId,
    required MapPalette palette,
  }) => LineStyleLayer(
    id: id,
    sourceId: sourceId,
    sourceLayerId: heatSourceLayerId,
    cap: const .literal(LineCap.round),
    join: const .literal(LineJoin.round),
    sortKey: _rides(),
    color: Expression.interpolate<Color>(
      const Interpolation.linear(),
      _rides(),
      <num, Expression<Color>>{
        for (final (int rides, Color color) in palette.heatStops)
          rides: Expression.literal(color),
      },
    ),
    width: _heatWidths(),
  );

  /// Le liseré de la chaleur, **sous** [heatLayer].
  static LineStyleLayer heatCasingLayer({
    required String id,
    required String sourceId,
    required MapPalette palette,
  }) => LineStyleLayer(
    id: id,
    sourceId: sourceId,
    sourceLayerId: heatSourceLayerId,
    cap: const .literal(LineCap.round),
    join: const .literal(LineJoin.round),
    sortKey: _rides(),
    color: .literal(palette.casing),
    width: _heatWidths(extra: 2 * MapStroke.heatCasing),
  );
}
