// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'map_contours_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$MapContoursDto {

/// Absolute template of the vector tiles, with {z}, {x} and {y}. Their only layer is 'contours': one line per height, 'ele' in metres, 'level' 1 for a major line and 0 for a minor one.
 String get tileUrl;/// Shallowest zoom that has tiles
 int get minZoom;/// Deepest zoom that has tiles; a client enlarges them above it
 int get maxZoom;/// Credit to show while the lines are on, an HTML fragment with links
 String get attribution;
/// Create a copy of MapContoursDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$MapContoursDtoCopyWith<MapContoursDto> get copyWith => _$MapContoursDtoCopyWithImpl<MapContoursDto>(this as MapContoursDto, _$identity);

  /// Serializes this MapContoursDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as MapContoursDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is MapContoursDto&&(identical(other.tileUrl, _this.tileUrl) || other.tileUrl == _this.tileUrl)&&(identical(other.minZoom, _this.minZoom) || other.minZoom == _this.minZoom)&&(identical(other.maxZoom, _this.maxZoom) || other.maxZoom == _this.maxZoom)&&(identical(other.attribution, _this.attribution) || other.attribution == _this.attribution));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as MapContoursDto;
  return Object.hash(runtimeType,_this.tileUrl,_this.minZoom,_this.maxZoom,_this.attribution);
}

@override
String toString() {
  final _this = this as MapContoursDto;
  return 'MapContoursDto(tileUrl: ${_this.tileUrl}, minZoom: ${_this.minZoom}, maxZoom: ${_this.maxZoom}, attribution: ${_this.attribution})';
}


}

/// @nodoc
abstract mixin class $MapContoursDtoCopyWith<$Res>  {
  factory $MapContoursDtoCopyWith(MapContoursDto value, $Res Function(MapContoursDto) _then) = _$MapContoursDtoCopyWithImpl;
@useResult
$Res call({
 String tileUrl, int minZoom, int maxZoom, String attribution
});




}
/// @nodoc
class _$MapContoursDtoCopyWithImpl<$Res>
    implements $MapContoursDtoCopyWith<$Res> {
  _$MapContoursDtoCopyWithImpl(this._self, this._then);

  final MapContoursDto _self;
  final $Res Function(MapContoursDto) _then;

/// Create a copy of MapContoursDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? tileUrl = null,Object? minZoom = null,Object? maxZoom = null,Object? attribution = null,}) {
  return _then(MapContoursDto(
tileUrl: null == tileUrl ? _self.tileUrl : tileUrl // ignore: cast_nullable_to_non_nullable
as String,minZoom: null == minZoom ? _self.minZoom : minZoom // ignore: cast_nullable_to_non_nullable
as int,maxZoom: null == maxZoom ? _self.maxZoom : maxZoom // ignore: cast_nullable_to_non_nullable
as int,attribution: null == attribution ? _self.attribution : attribution // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [MapContoursDto].
extension MapContoursDtoPatterns on MapContoursDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _MapContoursDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _MapContoursDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _MapContoursDto value)  $default,){
final _that = this;
switch (_that) {
case _MapContoursDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _MapContoursDto value)?  $default,){
final _that = this;
switch (_that) {
case _MapContoursDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String tileUrl,  int minZoom,  int maxZoom,  String attribution)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _MapContoursDto() when $default != null:
return $default(_that.tileUrl,_that.minZoom,_that.maxZoom,_that.attribution);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String tileUrl,  int minZoom,  int maxZoom,  String attribution)  $default,) {final _that = this;
switch (_that) {
case _MapContoursDto():
return $default(_that.tileUrl,_that.minZoom,_that.maxZoom,_that.attribution);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String tileUrl,  int minZoom,  int maxZoom,  String attribution)?  $default,) {final _that = this;
switch (_that) {
case _MapContoursDto() when $default != null:
return $default(_that.tileUrl,_that.minZoom,_that.maxZoom,_that.attribution);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _MapContoursDto implements MapContoursDto {
  const _MapContoursDto({required this.tileUrl, required this.minZoom, required this.maxZoom, required this.attribution});
  factory _MapContoursDto.fromJson(Map<String, dynamic> json) => _$MapContoursDtoFromJson(json);

/// Absolute template of the vector tiles, with {z}, {x} and {y}. Their only layer is 'contours': one line per height, 'ele' in metres, 'level' 1 for a major line and 0 for a minor one.
@override final  String tileUrl;
/// Shallowest zoom that has tiles
@override final  int minZoom;
/// Deepest zoom that has tiles; a client enlarges them above it
@override final  int maxZoom;
/// Credit to show while the lines are on, an HTML fragment with links
@override final  String attribution;

/// Create a copy of MapContoursDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$MapContoursDtoCopyWith<_MapContoursDto> get copyWith => __$MapContoursDtoCopyWithImpl<_MapContoursDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$MapContoursDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _MapContoursDto&&(identical(other.tileUrl, tileUrl) || other.tileUrl == tileUrl)&&(identical(other.minZoom, minZoom) || other.minZoom == minZoom)&&(identical(other.maxZoom, maxZoom) || other.maxZoom == maxZoom)&&(identical(other.attribution, attribution) || other.attribution == attribution));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,tileUrl,minZoom,maxZoom,attribution);
}

@override
String toString() {
    return 'MapContoursDto(tileUrl: $tileUrl, minZoom: $minZoom, maxZoom: $maxZoom, attribution: $attribution)';
}


}

/// @nodoc
abstract mixin class _$MapContoursDtoCopyWith<$Res> implements $MapContoursDtoCopyWith<$Res> {
  factory _$MapContoursDtoCopyWith(_MapContoursDto value, $Res Function(_MapContoursDto) _then) = __$MapContoursDtoCopyWithImpl;
@override @useResult
$Res call({
 String tileUrl, int minZoom, int maxZoom, String attribution
});




}
/// @nodoc
class __$MapContoursDtoCopyWithImpl<$Res>
    implements _$MapContoursDtoCopyWith<$Res> {
  __$MapContoursDtoCopyWithImpl(this._self, this._then);

  final _MapContoursDto _self;
  final $Res Function(_MapContoursDto) _then;

/// Create a copy of MapContoursDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? tileUrl = null,Object? minZoom = null,Object? maxZoom = null,Object? attribution = null,}) {
  return _then(_MapContoursDto(
tileUrl: null == tileUrl ? _self.tileUrl : tileUrl // ignore: cast_nullable_to_non_nullable
as String,minZoom: null == minZoom ? _self.minZoom : minZoom // ignore: cast_nullable_to_non_nullable
as int,maxZoom: null == maxZoom ? _self.maxZoom : maxZoom // ignore: cast_nullable_to_non_nullable
as int,attribution: null == attribution ? _self.attribution : attribution // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
