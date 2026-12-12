// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_generator_catalog_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteGeneratorCatalogResponse {

/// The ride type served
 String get type;/// The distance band served, in kilometres: the one nearest the distance asked
 int get distanceKm;/// The loops, by bearing from north clockwise; empty when nothing is prepared (the catalog is off, the start moved since the night, MTB, a new team)
 List<RouteGeneratorCatalogEntryDto> get routes;/// The team's usual start: its default start place, otherwise its location. Absent when it has neither
 GeoPoint? get start;/// When the oldest of the routes was prepared. Absent when nothing is prepared
 String? get preparedAt;
/// Create a copy of RouteGeneratorCatalogResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteGeneratorCatalogResponseCopyWith<RouteGeneratorCatalogResponse> get copyWith => _$RouteGeneratorCatalogResponseCopyWithImpl<RouteGeneratorCatalogResponse>(this as RouteGeneratorCatalogResponse, _$identity);

  /// Serializes this RouteGeneratorCatalogResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteGeneratorCatalogResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteGeneratorCatalogResponse&&(identical(other.type, _this.type) || other.type == _this.type)&&(identical(other.distanceKm, _this.distanceKm) || other.distanceKm == _this.distanceKm)&&const DeepCollectionEquality().equals(other.routes, _this.routes)&&(identical(other.start, _this.start) || other.start == _this.start)&&(identical(other.preparedAt, _this.preparedAt) || other.preparedAt == _this.preparedAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteGeneratorCatalogResponse;
  return Object.hash(runtimeType,_this.type,_this.distanceKm,const DeepCollectionEquality().hash(_this.routes),_this.start,_this.preparedAt);
}

@override
String toString() {
  final _this = this as RouteGeneratorCatalogResponse;
  return 'RouteGeneratorCatalogResponse(type: ${_this.type}, distanceKm: ${_this.distanceKm}, routes: ${_this.routes}, start: ${_this.start}, preparedAt: ${_this.preparedAt})';
}


}

/// @nodoc
abstract mixin class $RouteGeneratorCatalogResponseCopyWith<$Res>  {
  factory $RouteGeneratorCatalogResponseCopyWith(RouteGeneratorCatalogResponse value, $Res Function(RouteGeneratorCatalogResponse) _then) = _$RouteGeneratorCatalogResponseCopyWithImpl;
@useResult
$Res call({
 String type, int distanceKm, List<RouteGeneratorCatalogEntryDto> routes, GeoPoint? start, String? preparedAt
});


$GeoPointCopyWith<$Res>? get start;

}
/// @nodoc
class _$RouteGeneratorCatalogResponseCopyWithImpl<$Res>
    implements $RouteGeneratorCatalogResponseCopyWith<$Res> {
  _$RouteGeneratorCatalogResponseCopyWithImpl(this._self, this._then);

  final RouteGeneratorCatalogResponse _self;
  final $Res Function(RouteGeneratorCatalogResponse) _then;

/// Create a copy of RouteGeneratorCatalogResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? type = null,Object? distanceKm = null,Object? routes = null,Object? start = freezed,Object? preparedAt = freezed,}) {
  return _then(RouteGeneratorCatalogResponse(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,distanceKm: null == distanceKm ? _self.distanceKm : distanceKm // ignore: cast_nullable_to_non_nullable
as int,routes: null == routes ? _self.routes : routes // ignore: cast_nullable_to_non_nullable
as List<RouteGeneratorCatalogEntryDto>,start: freezed == start ? _self.start : start // ignore: cast_nullable_to_non_nullable
as GeoPoint?,preparedAt: freezed == preparedAt ? _self.preparedAt : preparedAt // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}
/// Create a copy of RouteGeneratorCatalogResponse
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$GeoPointCopyWith<$Res>? get start {
    if (_self.start == null) {
    return null;
  }

  return $GeoPointCopyWith<$Res>(_self.start!, (value) {
    return _then(_self.copyWith(start: value));
  });
}
}


/// Adds pattern-matching-related methods to [RouteGeneratorCatalogResponse].
extension RouteGeneratorCatalogResponsePatterns on RouteGeneratorCatalogResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteGeneratorCatalogResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteGeneratorCatalogResponse value)  $default,){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteGeneratorCatalogResponse value)?  $default,){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String type,  int distanceKm,  List<RouteGeneratorCatalogEntryDto> routes,  GeoPoint? start,  String? preparedAt)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogResponse() when $default != null:
return $default(_that.type,_that.distanceKm,_that.routes,_that.start,_that.preparedAt);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String type,  int distanceKm,  List<RouteGeneratorCatalogEntryDto> routes,  GeoPoint? start,  String? preparedAt)  $default,) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogResponse():
return $default(_that.type,_that.distanceKm,_that.routes,_that.start,_that.preparedAt);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String type,  int distanceKm,  List<RouteGeneratorCatalogEntryDto> routes,  GeoPoint? start,  String? preparedAt)?  $default,) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogResponse() when $default != null:
return $default(_that.type,_that.distanceKm,_that.routes,_that.start,_that.preparedAt);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteGeneratorCatalogResponse implements RouteGeneratorCatalogResponse {
  const _RouteGeneratorCatalogResponse({required this.type, required this.distanceKm, required  List<RouteGeneratorCatalogEntryDto> routes, this.start, this.preparedAt}): _routes = routes;
  factory _RouteGeneratorCatalogResponse.fromJson(Map<String, dynamic> json) => _$RouteGeneratorCatalogResponseFromJson(json);

/// The ride type served
@override final  String type;
/// The distance band served, in kilometres: the one nearest the distance asked
@override final  int distanceKm;
/// The loops, by bearing from north clockwise; empty when nothing is prepared (the catalog is off, the start moved since the night, MTB, a new team)
 final  List<RouteGeneratorCatalogEntryDto> _routes;
/// The loops, by bearing from north clockwise; empty when nothing is prepared (the catalog is off, the start moved since the night, MTB, a new team)
@override List<RouteGeneratorCatalogEntryDto> get routes {
  if (_routes is EqualUnmodifiableListView) return _routes;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_routes);
}

/// The team's usual start: its default start place, otherwise its location. Absent when it has neither
@override final  GeoPoint? start;
/// When the oldest of the routes was prepared. Absent when nothing is prepared
@override final  String? preparedAt;

/// Create a copy of RouteGeneratorCatalogResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteGeneratorCatalogResponseCopyWith<_RouteGeneratorCatalogResponse> get copyWith => __$RouteGeneratorCatalogResponseCopyWithImpl<_RouteGeneratorCatalogResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteGeneratorCatalogResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteGeneratorCatalogResponse&&(identical(other.type, type) || other.type == type)&&(identical(other.distanceKm, distanceKm) || other.distanceKm == distanceKm)&&const DeepCollectionEquality().equals(other.routes, _routes)&&(identical(other.start, start) || other.start == start)&&(identical(other.preparedAt, preparedAt) || other.preparedAt == preparedAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,type,distanceKm,const DeepCollectionEquality().hash(_routes),start,preparedAt);
}

@override
String toString() {
    return 'RouteGeneratorCatalogResponse(type: $type, distanceKm: $distanceKm, routes: $routes, start: $start, preparedAt: $preparedAt)';
}


}

/// @nodoc
abstract mixin class _$RouteGeneratorCatalogResponseCopyWith<$Res> implements $RouteGeneratorCatalogResponseCopyWith<$Res> {
  factory _$RouteGeneratorCatalogResponseCopyWith(_RouteGeneratorCatalogResponse value, $Res Function(_RouteGeneratorCatalogResponse) _then) = __$RouteGeneratorCatalogResponseCopyWithImpl;
@override @useResult
$Res call({
 String type, int distanceKm, List<RouteGeneratorCatalogEntryDto> routes, GeoPoint? start, String? preparedAt
});


@override $GeoPointCopyWith<$Res>? get start;

}
/// @nodoc
class __$RouteGeneratorCatalogResponseCopyWithImpl<$Res>
    implements _$RouteGeneratorCatalogResponseCopyWith<$Res> {
  __$RouteGeneratorCatalogResponseCopyWithImpl(this._self, this._then);

  final _RouteGeneratorCatalogResponse _self;
  final $Res Function(_RouteGeneratorCatalogResponse) _then;

/// Create a copy of RouteGeneratorCatalogResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? type = null,Object? distanceKm = null,Object? routes = null,Object? start = freezed,Object? preparedAt = freezed,}) {
  return _then(_RouteGeneratorCatalogResponse(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,distanceKm: null == distanceKm ? _self.distanceKm : distanceKm // ignore: cast_nullable_to_non_nullable
as int,routes: null == routes ? _self._routes : routes // ignore: cast_nullable_to_non_nullable
as List<RouteGeneratorCatalogEntryDto>,start: freezed == start ? _self.start : start // ignore: cast_nullable_to_non_nullable
as GeoPoint?,preparedAt: freezed == preparedAt ? _self.preparedAt : preparedAt // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

/// Create a copy of RouteGeneratorCatalogResponse
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$GeoPointCopyWith<$Res>? get start {
    if (_self.start == null) {
    return null;
  }

  return $GeoPointCopyWith<$Res>(_self.start!, (value) {
    return _then(_self.copyWith(start: value));
  });
}
}

// dart format on
