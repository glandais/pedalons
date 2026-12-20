// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'save_generated_route_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$SaveGeneratedRouteRequest {

/// The exact arguments given to generateRoutes
 RouteGeneratorRequest get generation;/// The fingerprint of the chosen candidate, as the proposal gave it
 String get fingerprint;/// Route name
 String get name;/// Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED otherwise, never PUBLIC
 String? get visibility;/// Surface type. Omitted: the generation's type, or the original's
 String? get surfaceType;
/// Create a copy of SaveGeneratedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$SaveGeneratedRouteRequestCopyWith<SaveGeneratedRouteRequest> get copyWith => _$SaveGeneratedRouteRequestCopyWithImpl<SaveGeneratedRouteRequest>(this as SaveGeneratedRouteRequest, _$identity);

  /// Serializes this SaveGeneratedRouteRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as SaveGeneratedRouteRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is SaveGeneratedRouteRequest&&(identical(other.generation, _this.generation) || other.generation == _this.generation)&&(identical(other.fingerprint, _this.fingerprint) || other.fingerprint == _this.fingerprint)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.visibility, _this.visibility) || other.visibility == _this.visibility)&&(identical(other.surfaceType, _this.surfaceType) || other.surfaceType == _this.surfaceType));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as SaveGeneratedRouteRequest;
  return Object.hash(runtimeType,_this.generation,_this.fingerprint,_this.name,_this.visibility,_this.surfaceType);
}

@override
String toString() {
  final _this = this as SaveGeneratedRouteRequest;
  return 'SaveGeneratedRouteRequest(generation: ${_this.generation}, fingerprint: ${_this.fingerprint}, name: ${_this.name}, visibility: ${_this.visibility}, surfaceType: ${_this.surfaceType})';
}


}

/// @nodoc
abstract mixin class $SaveGeneratedRouteRequestCopyWith<$Res>  {
  factory $SaveGeneratedRouteRequestCopyWith(SaveGeneratedRouteRequest value, $Res Function(SaveGeneratedRouteRequest) _then) = _$SaveGeneratedRouteRequestCopyWithImpl;
@useResult
$Res call({
 RouteGeneratorRequest generation, String fingerprint, String name, String? visibility, String? surfaceType
});


$RouteGeneratorRequestCopyWith<$Res> get generation;

}
/// @nodoc
class _$SaveGeneratedRouteRequestCopyWithImpl<$Res>
    implements $SaveGeneratedRouteRequestCopyWith<$Res> {
  _$SaveGeneratedRouteRequestCopyWithImpl(this._self, this._then);

  final SaveGeneratedRouteRequest _self;
  final $Res Function(SaveGeneratedRouteRequest) _then;

/// Create a copy of SaveGeneratedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? generation = null,Object? fingerprint = null,Object? name = null,Object? visibility = freezed,Object? surfaceType = freezed,}) {
  return _then(SaveGeneratedRouteRequest(
generation: null == generation ? _self.generation : generation // ignore: cast_nullable_to_non_nullable
as RouteGeneratorRequest,fingerprint: null == fingerprint ? _self.fingerprint : fingerprint // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,visibility: freezed == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String?,surfaceType: freezed == surfaceType ? _self.surfaceType : surfaceType // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}
/// Create a copy of SaveGeneratedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteGeneratorRequestCopyWith<$Res> get generation {
  
  return $RouteGeneratorRequestCopyWith<$Res>(_self.generation, (value) {
    return _then(_self.copyWith(generation: value));
  });
}
}


/// Adds pattern-matching-related methods to [SaveGeneratedRouteRequest].
extension SaveGeneratedRouteRequestPatterns on SaveGeneratedRouteRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _SaveGeneratedRouteRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _SaveGeneratedRouteRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _SaveGeneratedRouteRequest value)  $default,){
final _that = this;
switch (_that) {
case _SaveGeneratedRouteRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _SaveGeneratedRouteRequest value)?  $default,){
final _that = this;
switch (_that) {
case _SaveGeneratedRouteRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( RouteGeneratorRequest generation,  String fingerprint,  String name,  String? visibility,  String? surfaceType)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _SaveGeneratedRouteRequest() when $default != null:
return $default(_that.generation,_that.fingerprint,_that.name,_that.visibility,_that.surfaceType);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( RouteGeneratorRequest generation,  String fingerprint,  String name,  String? visibility,  String? surfaceType)  $default,) {final _that = this;
switch (_that) {
case _SaveGeneratedRouteRequest():
return $default(_that.generation,_that.fingerprint,_that.name,_that.visibility,_that.surfaceType);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( RouteGeneratorRequest generation,  String fingerprint,  String name,  String? visibility,  String? surfaceType)?  $default,) {final _that = this;
switch (_that) {
case _SaveGeneratedRouteRequest() when $default != null:
return $default(_that.generation,_that.fingerprint,_that.name,_that.visibility,_that.surfaceType);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _SaveGeneratedRouteRequest implements SaveGeneratedRouteRequest {
  const _SaveGeneratedRouteRequest({required this.generation, required this.fingerprint, required this.name, this.visibility, this.surfaceType});
  factory _SaveGeneratedRouteRequest.fromJson(Map<String, dynamic> json) => _$SaveGeneratedRouteRequestFromJson(json);

/// The exact arguments given to generateRoutes
@override final  RouteGeneratorRequest generation;
/// The fingerprint of the chosen candidate, as the proposal gave it
@override final  String fingerprint;
/// Route name
@override final  String name;
/// Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED otherwise, never PUBLIC
@override final  String? visibility;
/// Surface type. Omitted: the generation's type, or the original's
@override final  String? surfaceType;

/// Create a copy of SaveGeneratedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$SaveGeneratedRouteRequestCopyWith<_SaveGeneratedRouteRequest> get copyWith => __$SaveGeneratedRouteRequestCopyWithImpl<_SaveGeneratedRouteRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$SaveGeneratedRouteRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _SaveGeneratedRouteRequest&&(identical(other.generation, generation) || other.generation == generation)&&(identical(other.fingerprint, fingerprint) || other.fingerprint == fingerprint)&&(identical(other.name, name) || other.name == name)&&(identical(other.visibility, visibility) || other.visibility == visibility)&&(identical(other.surfaceType, surfaceType) || other.surfaceType == surfaceType));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,generation,fingerprint,name,visibility,surfaceType);
}

@override
String toString() {
    return 'SaveGeneratedRouteRequest(generation: $generation, fingerprint: $fingerprint, name: $name, visibility: $visibility, surfaceType: $surfaceType)';
}


}

/// @nodoc
abstract mixin class _$SaveGeneratedRouteRequestCopyWith<$Res> implements $SaveGeneratedRouteRequestCopyWith<$Res> {
  factory _$SaveGeneratedRouteRequestCopyWith(_SaveGeneratedRouteRequest value, $Res Function(_SaveGeneratedRouteRequest) _then) = __$SaveGeneratedRouteRequestCopyWithImpl;
@override @useResult
$Res call({
 RouteGeneratorRequest generation, String fingerprint, String name, String? visibility, String? surfaceType
});


@override $RouteGeneratorRequestCopyWith<$Res> get generation;

}
/// @nodoc
class __$SaveGeneratedRouteRequestCopyWithImpl<$Res>
    implements _$SaveGeneratedRouteRequestCopyWith<$Res> {
  __$SaveGeneratedRouteRequestCopyWithImpl(this._self, this._then);

  final _SaveGeneratedRouteRequest _self;
  final $Res Function(_SaveGeneratedRouteRequest) _then;

/// Create a copy of SaveGeneratedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? generation = null,Object? fingerprint = null,Object? name = null,Object? visibility = freezed,Object? surfaceType = freezed,}) {
  return _then(_SaveGeneratedRouteRequest(
generation: null == generation ? _self.generation : generation // ignore: cast_nullable_to_non_nullable
as RouteGeneratorRequest,fingerprint: null == fingerprint ? _self.fingerprint : fingerprint // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,visibility: freezed == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String?,surfaceType: freezed == surfaceType ? _self.surfaceType : surfaceType // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

/// Create a copy of SaveGeneratedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteGeneratorRequestCopyWith<$Res> get generation {
  
  return $RouteGeneratorRequestCopyWith<$Res>(_self.generation, (value) {
    return _then(_self.copyWith(generation: value));
  });
}
}

// dart format on
