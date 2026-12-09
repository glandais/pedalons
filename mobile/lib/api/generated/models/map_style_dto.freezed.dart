// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'map_style_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$MapStyleDto {

/// Stable style identifier, e.g. 'cycling'
 String get id;/// Human-readable label for the style switcher
 String get label;/// Section the switcher should list this style under — 'vector', 'satellite' or 'raster'. Clients group consecutive styles sharing a value and localise the heading themselves; an unknown value is rendered as its own section rather than dropped.
 String get group;/// URL of the MapLibre style document to load in light mode (or at all times when darkVariant is null). Either a third-party style document or, for a raster basemap the server wraps itself, a URL on /api/map/styles/{id}.json.
 String get url;/// How the client shades the relief over this basemap when the hillshade switch is on, and when it renders the light document (url), or at all times when darkHillshade is null. FULL: shadows and light. SHADOW: the same shadows and exaggeration with a fully transparent light, for a basemap the light would veil (aerial imagery, a raster map). NONE: no hillshade layer at all, for a basemap that already draws its relief; the client then disables its hillshade switch, keeping the user's preference for the next basemap.
 String get hillshade;/// URL of the style document to load instead of 'url' when the client renders in dark mode. Null when the style has no dark counterpart — the client then keeps using 'url'.
 String? get darkVariant;/// Credit the style document does not declare itself, to be displayed IN ADDITION to the attribution the map engine derives from that document — not instead of it. Null for a style that credits itself (most of them) and for a raster basemap, whose credit is already on the source of the wrapper served at /api/map/styles/{id}.json. Non-null only where the provider ships no attribution at all, which would otherwise render the basemap uncredited.
 String? get attribution;/// The hillshade mode to apply instead of 'hillshade' when the client renders the dark document (darkVariant). Null: same as 'hillshade'. Meaningless on a style without darkVariant.
 String? get darkHillshade;/// Id of a layer of the style document (light and dark alike) under which the client inserts the hillshade layer, so that contours, water, roads and labels stay above the shading. Null, or naming a layer the loaded document lacks: the client inserts it under the first layer whose type is not background, fill, raster or hillshade, or on top when there is none. The client's own overlays (routes, markers) always stay above the hillshade.
 String? get hillshadeBelow;/// The same basemap with its labels in another language, one entry per language: the local name, and under it its translation in that language. A client loads the entry of its interface language instead of 'url' / 'darkVariant' and falls back on them when its language is not listed. Null when the basemap is published in one language only.
 List<MapStyleLabelsDto>? get labels;
/// Create a copy of MapStyleDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$MapStyleDtoCopyWith<MapStyleDto> get copyWith => _$MapStyleDtoCopyWithImpl<MapStyleDto>(this as MapStyleDto, _$identity);

  /// Serializes this MapStyleDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as MapStyleDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is MapStyleDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.label, _this.label) || other.label == _this.label)&&(identical(other.group, _this.group) || other.group == _this.group)&&(identical(other.url, _this.url) || other.url == _this.url)&&(identical(other.hillshade, _this.hillshade) || other.hillshade == _this.hillshade)&&(identical(other.darkVariant, _this.darkVariant) || other.darkVariant == _this.darkVariant)&&(identical(other.attribution, _this.attribution) || other.attribution == _this.attribution)&&(identical(other.darkHillshade, _this.darkHillshade) || other.darkHillshade == _this.darkHillshade)&&(identical(other.hillshadeBelow, _this.hillshadeBelow) || other.hillshadeBelow == _this.hillshadeBelow)&&const DeepCollectionEquality().equals(other.labels, _this.labels));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as MapStyleDto;
  return Object.hash(runtimeType,_this.id,_this.label,_this.group,_this.url,_this.hillshade,_this.darkVariant,_this.attribution,_this.darkHillshade,_this.hillshadeBelow,const DeepCollectionEquality().hash(_this.labels));
}

@override
String toString() {
  final _this = this as MapStyleDto;
  return 'MapStyleDto(id: ${_this.id}, label: ${_this.label}, group: ${_this.group}, url: ${_this.url}, hillshade: ${_this.hillshade}, darkVariant: ${_this.darkVariant}, attribution: ${_this.attribution}, darkHillshade: ${_this.darkHillshade}, hillshadeBelow: ${_this.hillshadeBelow}, labels: ${_this.labels})';
}


}

/// @nodoc
abstract mixin class $MapStyleDtoCopyWith<$Res>  {
  factory $MapStyleDtoCopyWith(MapStyleDto value, $Res Function(MapStyleDto) _then) = _$MapStyleDtoCopyWithImpl;
@useResult
$Res call({
 String id, String label, String group, String url, String hillshade, String? darkVariant, String? attribution, String? darkHillshade, String? hillshadeBelow, List<MapStyleLabelsDto>? labels
});




}
/// @nodoc
class _$MapStyleDtoCopyWithImpl<$Res>
    implements $MapStyleDtoCopyWith<$Res> {
  _$MapStyleDtoCopyWithImpl(this._self, this._then);

  final MapStyleDto _self;
  final $Res Function(MapStyleDto) _then;

/// Create a copy of MapStyleDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? label = null,Object? group = null,Object? url = null,Object? hillshade = null,Object? darkVariant = freezed,Object? attribution = freezed,Object? darkHillshade = freezed,Object? hillshadeBelow = freezed,Object? labels = freezed,}) {
  return _then(MapStyleDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,label: null == label ? _self.label : label // ignore: cast_nullable_to_non_nullable
as String,group: null == group ? _self.group : group // ignore: cast_nullable_to_non_nullable
as String,url: null == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String,hillshade: null == hillshade ? _self.hillshade : hillshade // ignore: cast_nullable_to_non_nullable
as String,darkVariant: freezed == darkVariant ? _self.darkVariant : darkVariant // ignore: cast_nullable_to_non_nullable
as String?,attribution: freezed == attribution ? _self.attribution : attribution // ignore: cast_nullable_to_non_nullable
as String?,darkHillshade: freezed == darkHillshade ? _self.darkHillshade : darkHillshade // ignore: cast_nullable_to_non_nullable
as String?,hillshadeBelow: freezed == hillshadeBelow ? _self.hillshadeBelow : hillshadeBelow // ignore: cast_nullable_to_non_nullable
as String?,labels: freezed == labels ? _self.labels : labels // ignore: cast_nullable_to_non_nullable
as List<MapStyleLabelsDto>?,
  ));
}

}


/// Adds pattern-matching-related methods to [MapStyleDto].
extension MapStyleDtoPatterns on MapStyleDto {
/// A variant of `map` that fallback to returning `orElse`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _MapStyleDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _MapStyleDto() when $default != null:
return $default(_that);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// Callbacks receives the raw object, upcasted.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case final Subclass2 value:
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _MapStyleDto value)  $default,){
final _that = this;
switch (_that) {
case _MapStyleDto():
return $default(_that);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `map` that fallback to returning `null`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _MapStyleDto value)?  $default,){
final _that = this;
switch (_that) {
case _MapStyleDto() when $default != null:
return $default(_that);case _:
  return null;

}
}
/// A variant of `when` that fallback to an `orElse` callback.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String label,  String group,  String url,  String hillshade,  String? darkVariant,  String? attribution,  String? darkHillshade,  String? hillshadeBelow,  List<MapStyleLabelsDto>? labels)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _MapStyleDto() when $default != null:
return $default(_that.id,_that.label,_that.group,_that.url,_that.hillshade,_that.darkVariant,_that.attribution,_that.darkHillshade,_that.hillshadeBelow,_that.labels);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// As opposed to `map`, this offers destructuring.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case Subclass2(:final field2):
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String label,  String group,  String url,  String hillshade,  String? darkVariant,  String? attribution,  String? darkHillshade,  String? hillshadeBelow,  List<MapStyleLabelsDto>? labels)  $default,) {final _that = this;
switch (_that) {
case _MapStyleDto():
return $default(_that.id,_that.label,_that.group,_that.url,_that.hillshade,_that.darkVariant,_that.attribution,_that.darkHillshade,_that.hillshadeBelow,_that.labels);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `when` that fallback to returning `null`
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String label,  String group,  String url,  String hillshade,  String? darkVariant,  String? attribution,  String? darkHillshade,  String? hillshadeBelow,  List<MapStyleLabelsDto>? labels)?  $default,) {final _that = this;
switch (_that) {
case _MapStyleDto() when $default != null:
return $default(_that.id,_that.label,_that.group,_that.url,_that.hillshade,_that.darkVariant,_that.attribution,_that.darkHillshade,_that.hillshadeBelow,_that.labels);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _MapStyleDto implements MapStyleDto {
  const _MapStyleDto({required this.id, required this.label, required this.group, required this.url, required this.hillshade, this.darkVariant, this.attribution, this.darkHillshade, this.hillshadeBelow,  List<MapStyleLabelsDto>? labels}): _labels = labels;
  factory _MapStyleDto.fromJson(Map<String, dynamic> json) => _$MapStyleDtoFromJson(json);

/// Stable style identifier, e.g. 'cycling'
@override final  String id;
/// Human-readable label for the style switcher
@override final  String label;
/// Section the switcher should list this style under — 'vector', 'satellite' or 'raster'. Clients group consecutive styles sharing a value and localise the heading themselves; an unknown value is rendered as its own section rather than dropped.
@override final  String group;
/// URL of the MapLibre style document to load in light mode (or at all times when darkVariant is null). Either a third-party style document or, for a raster basemap the server wraps itself, a URL on /api/map/styles/{id}.json.
@override final  String url;
/// How the client shades the relief over this basemap when the hillshade switch is on, and when it renders the light document (url), or at all times when darkHillshade is null. FULL: shadows and light. SHADOW: the same shadows and exaggeration with a fully transparent light, for a basemap the light would veil (aerial imagery, a raster map). NONE: no hillshade layer at all, for a basemap that already draws its relief; the client then disables its hillshade switch, keeping the user's preference for the next basemap.
@override final  String hillshade;
/// URL of the style document to load instead of 'url' when the client renders in dark mode. Null when the style has no dark counterpart — the client then keeps using 'url'.
@override final  String? darkVariant;
/// Credit the style document does not declare itself, to be displayed IN ADDITION to the attribution the map engine derives from that document — not instead of it. Null for a style that credits itself (most of them) and for a raster basemap, whose credit is already on the source of the wrapper served at /api/map/styles/{id}.json. Non-null only where the provider ships no attribution at all, which would otherwise render the basemap uncredited.
@override final  String? attribution;
/// The hillshade mode to apply instead of 'hillshade' when the client renders the dark document (darkVariant). Null: same as 'hillshade'. Meaningless on a style without darkVariant.
@override final  String? darkHillshade;
/// Id of a layer of the style document (light and dark alike) under which the client inserts the hillshade layer, so that contours, water, roads and labels stay above the shading. Null, or naming a layer the loaded document lacks: the client inserts it under the first layer whose type is not background, fill, raster or hillshade, or on top when there is none. The client's own overlays (routes, markers) always stay above the hillshade.
@override final  String? hillshadeBelow;
/// The same basemap with its labels in another language, one entry per language: the local name, and under it its translation in that language. A client loads the entry of its interface language instead of 'url' / 'darkVariant' and falls back on them when its language is not listed. Null when the basemap is published in one language only.
 final  List<MapStyleLabelsDto>? _labels;
/// The same basemap with its labels in another language, one entry per language: the local name, and under it its translation in that language. A client loads the entry of its interface language instead of 'url' / 'darkVariant' and falls back on them when its language is not listed. Null when the basemap is published in one language only.
@override List<MapStyleLabelsDto>? get labels {
  final value = _labels;
  if (value == null) return null;
  if (_labels is EqualUnmodifiableListView) return _labels;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(value);
}


/// Create a copy of MapStyleDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$MapStyleDtoCopyWith<_MapStyleDto> get copyWith => __$MapStyleDtoCopyWithImpl<_MapStyleDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$MapStyleDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _MapStyleDto&&(identical(other.id, id) || other.id == id)&&(identical(other.label, label) || other.label == label)&&(identical(other.group, group) || other.group == group)&&(identical(other.url, url) || other.url == url)&&(identical(other.hillshade, hillshade) || other.hillshade == hillshade)&&(identical(other.darkVariant, darkVariant) || other.darkVariant == darkVariant)&&(identical(other.attribution, attribution) || other.attribution == attribution)&&(identical(other.darkHillshade, darkHillshade) || other.darkHillshade == darkHillshade)&&(identical(other.hillshadeBelow, hillshadeBelow) || other.hillshadeBelow == hillshadeBelow)&&const DeepCollectionEquality().equals(other.labels, _labels));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,id,label,group,url,hillshade,darkVariant,attribution,darkHillshade,hillshadeBelow,const DeepCollectionEquality().hash(_labels));
}

@override
String toString() {
    return 'MapStyleDto(id: $id, label: $label, group: $group, url: $url, hillshade: $hillshade, darkVariant: $darkVariant, attribution: $attribution, darkHillshade: $darkHillshade, hillshadeBelow: $hillshadeBelow, labels: $labels)';
}


}

/// @nodoc
abstract mixin class _$MapStyleDtoCopyWith<$Res> implements $MapStyleDtoCopyWith<$Res> {
  factory _$MapStyleDtoCopyWith(_MapStyleDto value, $Res Function(_MapStyleDto) _then) = __$MapStyleDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, String label, String group, String url, String hillshade, String? darkVariant, String? attribution, String? darkHillshade, String? hillshadeBelow, List<MapStyleLabelsDto>? labels
});




}
/// @nodoc
class __$MapStyleDtoCopyWithImpl<$Res>
    implements _$MapStyleDtoCopyWith<$Res> {
  __$MapStyleDtoCopyWithImpl(this._self, this._then);

  final _MapStyleDto _self;
  final $Res Function(_MapStyleDto) _then;

/// Create a copy of MapStyleDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? label = null,Object? group = null,Object? url = null,Object? hillshade = null,Object? darkVariant = freezed,Object? attribution = freezed,Object? darkHillshade = freezed,Object? hillshadeBelow = freezed,Object? labels = freezed,}) {
  return _then(_MapStyleDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,label: null == label ? _self.label : label // ignore: cast_nullable_to_non_nullable
as String,group: null == group ? _self.group : group // ignore: cast_nullable_to_non_nullable
as String,url: null == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String,hillshade: null == hillshade ? _self.hillshade : hillshade // ignore: cast_nullable_to_non_nullable
as String,darkVariant: freezed == darkVariant ? _self.darkVariant : darkVariant // ignore: cast_nullable_to_non_nullable
as String?,attribution: freezed == attribution ? _self.attribution : attribution // ignore: cast_nullable_to_non_nullable
as String?,darkHillshade: freezed == darkHillshade ? _self.darkHillshade : darkHillshade // ignore: cast_nullable_to_non_nullable
as String?,hillshadeBelow: freezed == hillshadeBelow ? _self.hillshadeBelow : hillshadeBelow // ignore: cast_nullable_to_non_nullable
as String?,labels: freezed == labels ? _self._labels : labels // ignore: cast_nullable_to_non_nullable
as List<MapStyleLabelsDto>?,
  ));
}


}

// dart format on
