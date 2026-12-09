// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'map_style_labels_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$MapStyleLabelsDto {

/// ISO 639-1 language code of the labels, lowercase, e.g. 'fr'
 String get language;/// Style document to load instead of the basemap's 'url' for a client in this language.
 String get url;/// Style document to load instead of the basemap's 'darkVariant' for a client in this language. Null when the basemap has no dark counterpart.
 String? get darkVariant;
/// Create a copy of MapStyleLabelsDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$MapStyleLabelsDtoCopyWith<MapStyleLabelsDto> get copyWith => _$MapStyleLabelsDtoCopyWithImpl<MapStyleLabelsDto>(this as MapStyleLabelsDto, _$identity);

  /// Serializes this MapStyleLabelsDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as MapStyleLabelsDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is MapStyleLabelsDto&&(identical(other.language, _this.language) || other.language == _this.language)&&(identical(other.url, _this.url) || other.url == _this.url)&&(identical(other.darkVariant, _this.darkVariant) || other.darkVariant == _this.darkVariant));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as MapStyleLabelsDto;
  return Object.hash(runtimeType,_this.language,_this.url,_this.darkVariant);
}

@override
String toString() {
  final _this = this as MapStyleLabelsDto;
  return 'MapStyleLabelsDto(language: ${_this.language}, url: ${_this.url}, darkVariant: ${_this.darkVariant})';
}


}

/// @nodoc
abstract mixin class $MapStyleLabelsDtoCopyWith<$Res>  {
  factory $MapStyleLabelsDtoCopyWith(MapStyleLabelsDto value, $Res Function(MapStyleLabelsDto) _then) = _$MapStyleLabelsDtoCopyWithImpl;
@useResult
$Res call({
 String language, String url, String? darkVariant
});




}
/// @nodoc
class _$MapStyleLabelsDtoCopyWithImpl<$Res>
    implements $MapStyleLabelsDtoCopyWith<$Res> {
  _$MapStyleLabelsDtoCopyWithImpl(this._self, this._then);

  final MapStyleLabelsDto _self;
  final $Res Function(MapStyleLabelsDto) _then;

/// Create a copy of MapStyleLabelsDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? language = null,Object? url = null,Object? darkVariant = freezed,}) {
  return _then(MapStyleLabelsDto(
language: null == language ? _self.language : language // ignore: cast_nullable_to_non_nullable
as String,url: null == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String,darkVariant: freezed == darkVariant ? _self.darkVariant : darkVariant // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [MapStyleLabelsDto].
extension MapStyleLabelsDtoPatterns on MapStyleLabelsDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _MapStyleLabelsDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _MapStyleLabelsDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _MapStyleLabelsDto value)  $default,){
final _that = this;
switch (_that) {
case _MapStyleLabelsDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _MapStyleLabelsDto value)?  $default,){
final _that = this;
switch (_that) {
case _MapStyleLabelsDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String language,  String url,  String? darkVariant)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _MapStyleLabelsDto() when $default != null:
return $default(_that.language,_that.url,_that.darkVariant);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String language,  String url,  String? darkVariant)  $default,) {final _that = this;
switch (_that) {
case _MapStyleLabelsDto():
return $default(_that.language,_that.url,_that.darkVariant);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String language,  String url,  String? darkVariant)?  $default,) {final _that = this;
switch (_that) {
case _MapStyleLabelsDto() when $default != null:
return $default(_that.language,_that.url,_that.darkVariant);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _MapStyleLabelsDto implements MapStyleLabelsDto {
  const _MapStyleLabelsDto({required this.language, required this.url, this.darkVariant});
  factory _MapStyleLabelsDto.fromJson(Map<String, dynamic> json) => _$MapStyleLabelsDtoFromJson(json);

/// ISO 639-1 language code of the labels, lowercase, e.g. 'fr'
@override final  String language;
/// Style document to load instead of the basemap's 'url' for a client in this language.
@override final  String url;
/// Style document to load instead of the basemap's 'darkVariant' for a client in this language. Null when the basemap has no dark counterpart.
@override final  String? darkVariant;

/// Create a copy of MapStyleLabelsDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$MapStyleLabelsDtoCopyWith<_MapStyleLabelsDto> get copyWith => __$MapStyleLabelsDtoCopyWithImpl<_MapStyleLabelsDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$MapStyleLabelsDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _MapStyleLabelsDto&&(identical(other.language, language) || other.language == language)&&(identical(other.url, url) || other.url == url)&&(identical(other.darkVariant, darkVariant) || other.darkVariant == darkVariant));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,language,url,darkVariant);
}

@override
String toString() {
    return 'MapStyleLabelsDto(language: $language, url: $url, darkVariant: $darkVariant)';
}


}

/// @nodoc
abstract mixin class _$MapStyleLabelsDtoCopyWith<$Res> implements $MapStyleLabelsDtoCopyWith<$Res> {
  factory _$MapStyleLabelsDtoCopyWith(_MapStyleLabelsDto value, $Res Function(_MapStyleLabelsDto) _then) = __$MapStyleLabelsDtoCopyWithImpl;
@override @useResult
$Res call({
 String language, String url, String? darkVariant
});




}
/// @nodoc
class __$MapStyleLabelsDtoCopyWithImpl<$Res>
    implements _$MapStyleLabelsDtoCopyWith<$Res> {
  __$MapStyleLabelsDtoCopyWithImpl(this._self, this._then);

  final _MapStyleLabelsDto _self;
  final $Res Function(_MapStyleLabelsDto) _then;

/// Create a copy of MapStyleLabelsDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? language = null,Object? url = null,Object? darkVariant = freezed,}) {
  return _then(_MapStyleLabelsDto(
language: null == language ? _self.language : language // ignore: cast_nullable_to_non_nullable
as String,url: null == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String,darkVariant: freezed == darkVariant ? _self.darkVariant : darkVariant // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
