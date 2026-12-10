// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_lineage_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteLineageDto {

/// Parent route ID (TSID)
 String get id;/// Parent route slug
 String get slug;/// Parent route name
 String get name;/// Metres the variant shares with this route, at most the variant's distance
 double get sharedM;
/// Create a copy of RouteLineageDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteLineageDtoCopyWith<RouteLineageDto> get copyWith => _$RouteLineageDtoCopyWithImpl<RouteLineageDto>(this as RouteLineageDto, _$identity);

  /// Serializes this RouteLineageDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteLineageDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteLineageDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.slug, _this.slug) || other.slug == _this.slug)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.sharedM, _this.sharedM) || other.sharedM == _this.sharedM));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteLineageDto;
  return Object.hash(runtimeType,_this.id,_this.slug,_this.name,_this.sharedM);
}

@override
String toString() {
  final _this = this as RouteLineageDto;
  return 'RouteLineageDto(id: ${_this.id}, slug: ${_this.slug}, name: ${_this.name}, sharedM: ${_this.sharedM})';
}


}

/// @nodoc
abstract mixin class $RouteLineageDtoCopyWith<$Res>  {
  factory $RouteLineageDtoCopyWith(RouteLineageDto value, $Res Function(RouteLineageDto) _then) = _$RouteLineageDtoCopyWithImpl;
@useResult
$Res call({
 String id, String slug, String name, double sharedM
});




}
/// @nodoc
class _$RouteLineageDtoCopyWithImpl<$Res>
    implements $RouteLineageDtoCopyWith<$Res> {
  _$RouteLineageDtoCopyWithImpl(this._self, this._then);

  final RouteLineageDto _self;
  final $Res Function(RouteLineageDto) _then;

/// Create a copy of RouteLineageDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? slug = null,Object? name = null,Object? sharedM = null,}) {
  return _then(RouteLineageDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,sharedM: null == sharedM ? _self.sharedM : sharedM // ignore: cast_nullable_to_non_nullable
as double,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteLineageDto].
extension RouteLineageDtoPatterns on RouteLineageDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteLineageDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteLineageDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteLineageDto value)  $default,){
final _that = this;
switch (_that) {
case _RouteLineageDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteLineageDto value)?  $default,){
final _that = this;
switch (_that) {
case _RouteLineageDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String slug,  String name,  double sharedM)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteLineageDto() when $default != null:
return $default(_that.id,_that.slug,_that.name,_that.sharedM);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String slug,  String name,  double sharedM)  $default,) {final _that = this;
switch (_that) {
case _RouteLineageDto():
return $default(_that.id,_that.slug,_that.name,_that.sharedM);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String slug,  String name,  double sharedM)?  $default,) {final _that = this;
switch (_that) {
case _RouteLineageDto() when $default != null:
return $default(_that.id,_that.slug,_that.name,_that.sharedM);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteLineageDto implements RouteLineageDto {
  const _RouteLineageDto({required this.id, required this.slug, required this.name, required this.sharedM});
  factory _RouteLineageDto.fromJson(Map<String, dynamic> json) => _$RouteLineageDtoFromJson(json);

/// Parent route ID (TSID)
@override final  String id;
/// Parent route slug
@override final  String slug;
/// Parent route name
@override final  String name;
/// Metres the variant shares with this route, at most the variant's distance
@override final  double sharedM;

/// Create a copy of RouteLineageDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteLineageDtoCopyWith<_RouteLineageDto> get copyWith => __$RouteLineageDtoCopyWithImpl<_RouteLineageDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteLineageDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteLineageDto&&(identical(other.id, id) || other.id == id)&&(identical(other.slug, slug) || other.slug == slug)&&(identical(other.name, name) || other.name == name)&&(identical(other.sharedM, sharedM) || other.sharedM == sharedM));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,id,slug,name,sharedM);
}

@override
String toString() {
    return 'RouteLineageDto(id: $id, slug: $slug, name: $name, sharedM: $sharedM)';
}


}

/// @nodoc
abstract mixin class _$RouteLineageDtoCopyWith<$Res> implements $RouteLineageDtoCopyWith<$Res> {
  factory _$RouteLineageDtoCopyWith(_RouteLineageDto value, $Res Function(_RouteLineageDto) _then) = __$RouteLineageDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, String slug, String name, double sharedM
});




}
/// @nodoc
class __$RouteLineageDtoCopyWithImpl<$Res>
    implements _$RouteLineageDtoCopyWith<$Res> {
  __$RouteLineageDtoCopyWithImpl(this._self, this._then);

  final _RouteLineageDto _self;
  final $Res Function(_RouteLineageDto) _then;

/// Create a copy of RouteLineageDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? slug = null,Object? name = null,Object? sharedM = null,}) {
  return _then(_RouteLineageDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,sharedM: null == sharedM ? _self.sharedM : sharedM // ignore: cast_nullable_to_non_nullable
as double,
  ));
}


}

// dart format on
