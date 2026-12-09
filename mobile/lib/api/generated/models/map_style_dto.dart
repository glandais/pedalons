// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'hillshade_mode.dart';
import 'map_style_labels_dto.dart';

part 'map_style_dto.freezed.dart';
part 'map_style_dto.g.dart';

/// A basemap style the clients may offer
@Freezed()
abstract class MapStyleDto with _$MapStyleDto {
  const factory MapStyleDto({
    /// Stable style identifier, e.g. 'cycling'
    required String id,

    /// Human-readable label for the style switcher
    required String label,

    /// Section the switcher should list this style under — 'vector', 'satellite' or 'raster'. Clients group consecutive styles sharing a value and localise the heading themselves; an unknown value is rendered as its own section rather than dropped.
    required String group,

    /// URL of the MapLibre style document to load in light mode (or at all times when darkVariant is null). Either a third-party style document or, for a raster basemap the server wraps itself, a URL on /api/map/styles/{id}.json.
    required String url,

    /// How the client shades the relief over this basemap when the hillshade switch is on, and when it renders the light document (url), or at all times when darkHillshade is null. FULL: shadows and light. SHADOW: the same shadows and exaggeration with a fully transparent light, for a basemap the light would veil (aerial imagery, a raster map). NONE: no hillshade layer at all, for a basemap that already draws its relief; the client then disables its hillshade switch, keeping the user's preference for the next basemap.
    required String hillshade,

    /// URL of the style document to load instead of 'url' when the client renders in dark mode. Null when the style has no dark counterpart — the client then keeps using 'url'.
    String? darkVariant,

    /// Credit the style document does not declare itself, to be displayed IN ADDITION to the attribution the map engine derives from that document — not instead of it. Null for a style that credits itself (most of them) and for a raster basemap, whose credit is already on the source of the wrapper served at /api/map/styles/{id}.json. Non-null only where the provider ships no attribution at all, which would otherwise render the basemap uncredited.
    String? attribution,

    /// The hillshade mode to apply instead of 'hillshade' when the client renders the dark document (darkVariant). Null: same as 'hillshade'. Meaningless on a style without darkVariant.
    String? darkHillshade,

    /// Id of a layer of the style document (light and dark alike) under which the client inserts the hillshade layer, so that contours, water, roads and labels stay above the shading. Null, or naming a layer the loaded document lacks: the client inserts it under the first layer whose type is not background, fill, raster or hillshade, or on top when there is none. The client's own overlays (routes, markers) always stay above the hillshade.
    String? hillshadeBelow,

    /// The same basemap with its labels in another language, one entry per language: the local name, and under it its translation in that language. A client loads the entry of its interface language instead of 'url' / 'darkVariant' and falls back on them when its language is not listed. Null when the basemap is published in one language only.
    List<MapStyleLabelsDto>? labels,
  }) = _MapStyleDto;

  factory MapStyleDto.fromJson(Map<String, Object?> json) =>
      _$MapStyleDtoFromJson(json);
}
