// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_generator_catalog_entry_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteGeneratorCatalogEntryDto {

/// The bearing the loop was asked towards
 String get bearing;/// The loop
 GeneratedRouteDto get route;
/// Create a copy of RouteGeneratorCatalogEntryDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteGeneratorCatalogEntryDtoCopyWith<RouteGeneratorCatalogEntryDto> get copyWith => _$RouteGeneratorCatalogEntryDtoCopyWithImpl<RouteGeneratorCatalogEntryDto>(this as RouteGeneratorCatalogEntryDto, _$identity);

  /// Serializes this RouteGeneratorCatalogEntryDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteGeneratorCatalogEntryDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteGeneratorCatalogEntryDto&&(identical(other.bearing, _this.bearing) || other.bearing == _this.bearing)&&(identical(other.route, _this.route) || other.route == _this.route));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteGeneratorCatalogEntryDto;
  return Object.hash(runtimeType,_this.bearing,_this.route);
}

@override
String toString() {
  final _this = this as RouteGeneratorCatalogEntryDto;
  return 'RouteGeneratorCatalogEntryDto(bearing: ${_this.bearing}, route: ${_this.route})';
}


}

/// @nodoc
abstract mixin class $RouteGeneratorCatalogEntryDtoCopyWith<$Res>  {
  factory $RouteGeneratorCatalogEntryDtoCopyWith(RouteGeneratorCatalogEntryDto value, $Res Function(RouteGeneratorCatalogEntryDto) _then) = _$RouteGeneratorCatalogEntryDtoCopyWithImpl;
@useResult
$Res call({
 String bearing, GeneratedRouteDto route
});


$GeneratedRouteDtoCopyWith<$Res> get route;

}
/// @nodoc
class _$RouteGeneratorCatalogEntryDtoCopyWithImpl<$Res>
    implements $RouteGeneratorCatalogEntryDtoCopyWith<$Res> {
  _$RouteGeneratorCatalogEntryDtoCopyWithImpl(this._self, this._then);

  final RouteGeneratorCatalogEntryDto _self;
  final $Res Function(RouteGeneratorCatalogEntryDto) _then;

/// Create a copy of RouteGeneratorCatalogEntryDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? bearing = null,Object? route = null,}) {
  return _then(RouteGeneratorCatalogEntryDto(
bearing: null == bearing ? _self.bearing : bearing // ignore: cast_nullable_to_non_nullable
as String,route: null == route ? _self.route : route // ignore: cast_nullable_to_non_nullable
as GeneratedRouteDto,
  ));
}
/// Create a copy of RouteGeneratorCatalogEntryDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$GeneratedRouteDtoCopyWith<$Res> get route {
  
  return $GeneratedRouteDtoCopyWith<$Res>(_self.route, (value) {
    return _then(_self.copyWith(route: value));
  });
}
}


/// Adds pattern-matching-related methods to [RouteGeneratorCatalogEntryDto].
extension RouteGeneratorCatalogEntryDtoPatterns on RouteGeneratorCatalogEntryDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteGeneratorCatalogEntryDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogEntryDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteGeneratorCatalogEntryDto value)  $default,){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogEntryDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteGeneratorCatalogEntryDto value)?  $default,){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogEntryDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String bearing,  GeneratedRouteDto route)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogEntryDto() when $default != null:
return $default(_that.bearing,_that.route);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String bearing,  GeneratedRouteDto route)  $default,) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogEntryDto():
return $default(_that.bearing,_that.route);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String bearing,  GeneratedRouteDto route)?  $default,) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogEntryDto() when $default != null:
return $default(_that.bearing,_that.route);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteGeneratorCatalogEntryDto implements RouteGeneratorCatalogEntryDto {
  const _RouteGeneratorCatalogEntryDto({required this.bearing, required this.route});
  factory _RouteGeneratorCatalogEntryDto.fromJson(Map<String, dynamic> json) => _$RouteGeneratorCatalogEntryDtoFromJson(json);

/// The bearing the loop was asked towards
@override final  String bearing;
/// The loop
@override final  GeneratedRouteDto route;

/// Create a copy of RouteGeneratorCatalogEntryDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteGeneratorCatalogEntryDtoCopyWith<_RouteGeneratorCatalogEntryDto> get copyWith => __$RouteGeneratorCatalogEntryDtoCopyWithImpl<_RouteGeneratorCatalogEntryDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteGeneratorCatalogEntryDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteGeneratorCatalogEntryDto&&(identical(other.bearing, bearing) || other.bearing == bearing)&&(identical(other.route, route) || other.route == route));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,bearing,route);
}

@override
String toString() {
    return 'RouteGeneratorCatalogEntryDto(bearing: $bearing, route: $route)';
}


}

/// @nodoc
abstract mixin class _$RouteGeneratorCatalogEntryDtoCopyWith<$Res> implements $RouteGeneratorCatalogEntryDtoCopyWith<$Res> {
  factory _$RouteGeneratorCatalogEntryDtoCopyWith(_RouteGeneratorCatalogEntryDto value, $Res Function(_RouteGeneratorCatalogEntryDto) _then) = __$RouteGeneratorCatalogEntryDtoCopyWithImpl;
@override @useResult
$Res call({
 String bearing, GeneratedRouteDto route
});


@override $GeneratedRouteDtoCopyWith<$Res> get route;

}
/// @nodoc
class __$RouteGeneratorCatalogEntryDtoCopyWithImpl<$Res>
    implements _$RouteGeneratorCatalogEntryDtoCopyWith<$Res> {
  __$RouteGeneratorCatalogEntryDtoCopyWithImpl(this._self, this._then);

  final _RouteGeneratorCatalogEntryDto _self;
  final $Res Function(_RouteGeneratorCatalogEntryDto) _then;

/// Create a copy of RouteGeneratorCatalogEntryDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? bearing = null,Object? route = null,}) {
  return _then(_RouteGeneratorCatalogEntryDto(
bearing: null == bearing ? _self.bearing : bearing // ignore: cast_nullable_to_non_nullable
as String,route: null == route ? _self.route : route // ignore: cast_nullable_to_non_nullable
as GeneratedRouteDto,
  ));
}

/// Create a copy of RouteGeneratorCatalogEntryDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$GeneratedRouteDtoCopyWith<$Res> get route {
  
  return $GeneratedRouteDtoCopyWith<$Res>(_self.route, (value) {
    return _then(_self.copyWith(route: value));
  });
}
}

// dart format on
