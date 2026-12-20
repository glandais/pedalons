// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'save_retouched_route_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$SaveRetouchedRouteRequest {

/// The exact arguments given to retouchRoute
 RouteRetouchRequest get retouch;/// The fingerprint of the chosen candidate, as the proposal gave it
 String get fingerprint;/// Route name
 String get name;/// Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED otherwise, never PUBLIC
 String? get visibility;/// Surface type. Omitted: the generation's type, or the original's
 String? get surfaceType;
/// Create a copy of SaveRetouchedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$SaveRetouchedRouteRequestCopyWith<SaveRetouchedRouteRequest> get copyWith => _$SaveRetouchedRouteRequestCopyWithImpl<SaveRetouchedRouteRequest>(this as SaveRetouchedRouteRequest, _$identity);

  /// Serializes this SaveRetouchedRouteRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as SaveRetouchedRouteRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is SaveRetouchedRouteRequest&&(identical(other.retouch, _this.retouch) || other.retouch == _this.retouch)&&(identical(other.fingerprint, _this.fingerprint) || other.fingerprint == _this.fingerprint)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.visibility, _this.visibility) || other.visibility == _this.visibility)&&(identical(other.surfaceType, _this.surfaceType) || other.surfaceType == _this.surfaceType));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as SaveRetouchedRouteRequest;
  return Object.hash(runtimeType,_this.retouch,_this.fingerprint,_this.name,_this.visibility,_this.surfaceType);
}

@override
String toString() {
  final _this = this as SaveRetouchedRouteRequest;
  return 'SaveRetouchedRouteRequest(retouch: ${_this.retouch}, fingerprint: ${_this.fingerprint}, name: ${_this.name}, visibility: ${_this.visibility}, surfaceType: ${_this.surfaceType})';
}


}

/// @nodoc
abstract mixin class $SaveRetouchedRouteRequestCopyWith<$Res>  {
  factory $SaveRetouchedRouteRequestCopyWith(SaveRetouchedRouteRequest value, $Res Function(SaveRetouchedRouteRequest) _then) = _$SaveRetouchedRouteRequestCopyWithImpl;
@useResult
$Res call({
 RouteRetouchRequest retouch, String fingerprint, String name, String? visibility, String? surfaceType
});


$RouteRetouchRequestCopyWith<$Res> get retouch;

}
/// @nodoc
class _$SaveRetouchedRouteRequestCopyWithImpl<$Res>
    implements $SaveRetouchedRouteRequestCopyWith<$Res> {
  _$SaveRetouchedRouteRequestCopyWithImpl(this._self, this._then);

  final SaveRetouchedRouteRequest _self;
  final $Res Function(SaveRetouchedRouteRequest) _then;

/// Create a copy of SaveRetouchedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? retouch = null,Object? fingerprint = null,Object? name = null,Object? visibility = freezed,Object? surfaceType = freezed,}) {
  return _then(SaveRetouchedRouteRequest(
retouch: null == retouch ? _self.retouch : retouch // ignore: cast_nullable_to_non_nullable
as RouteRetouchRequest,fingerprint: null == fingerprint ? _self.fingerprint : fingerprint // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,visibility: freezed == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String?,surfaceType: freezed == surfaceType ? _self.surfaceType : surfaceType // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}
/// Create a copy of SaveRetouchedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteRetouchRequestCopyWith<$Res> get retouch {
  
  return $RouteRetouchRequestCopyWith<$Res>(_self.retouch, (value) {
    return _then(_self.copyWith(retouch: value));
  });
}
}


/// Adds pattern-matching-related methods to [SaveRetouchedRouteRequest].
extension SaveRetouchedRouteRequestPatterns on SaveRetouchedRouteRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _SaveRetouchedRouteRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _SaveRetouchedRouteRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _SaveRetouchedRouteRequest value)  $default,){
final _that = this;
switch (_that) {
case _SaveRetouchedRouteRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _SaveRetouchedRouteRequest value)?  $default,){
final _that = this;
switch (_that) {
case _SaveRetouchedRouteRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( RouteRetouchRequest retouch,  String fingerprint,  String name,  String? visibility,  String? surfaceType)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _SaveRetouchedRouteRequest() when $default != null:
return $default(_that.retouch,_that.fingerprint,_that.name,_that.visibility,_that.surfaceType);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( RouteRetouchRequest retouch,  String fingerprint,  String name,  String? visibility,  String? surfaceType)  $default,) {final _that = this;
switch (_that) {
case _SaveRetouchedRouteRequest():
return $default(_that.retouch,_that.fingerprint,_that.name,_that.visibility,_that.surfaceType);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( RouteRetouchRequest retouch,  String fingerprint,  String name,  String? visibility,  String? surfaceType)?  $default,) {final _that = this;
switch (_that) {
case _SaveRetouchedRouteRequest() when $default != null:
return $default(_that.retouch,_that.fingerprint,_that.name,_that.visibility,_that.surfaceType);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _SaveRetouchedRouteRequest implements SaveRetouchedRouteRequest {
  const _SaveRetouchedRouteRequest({required this.retouch, required this.fingerprint, required this.name, this.visibility, this.surfaceType});
  factory _SaveRetouchedRouteRequest.fromJson(Map<String, dynamic> json) => _$SaveRetouchedRouteRequestFromJson(json);

/// The exact arguments given to retouchRoute
@override final  RouteRetouchRequest retouch;
/// The fingerprint of the chosen candidate, as the proposal gave it
@override final  String fingerprint;
/// Route name
@override final  String name;
/// Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED otherwise, never PUBLIC
@override final  String? visibility;
/// Surface type. Omitted: the generation's type, or the original's
@override final  String? surfaceType;

/// Create a copy of SaveRetouchedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$SaveRetouchedRouteRequestCopyWith<_SaveRetouchedRouteRequest> get copyWith => __$SaveRetouchedRouteRequestCopyWithImpl<_SaveRetouchedRouteRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$SaveRetouchedRouteRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _SaveRetouchedRouteRequest&&(identical(other.retouch, retouch) || other.retouch == retouch)&&(identical(other.fingerprint, fingerprint) || other.fingerprint == fingerprint)&&(identical(other.name, name) || other.name == name)&&(identical(other.visibility, visibility) || other.visibility == visibility)&&(identical(other.surfaceType, surfaceType) || other.surfaceType == surfaceType));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,retouch,fingerprint,name,visibility,surfaceType);
}

@override
String toString() {
    return 'SaveRetouchedRouteRequest(retouch: $retouch, fingerprint: $fingerprint, name: $name, visibility: $visibility, surfaceType: $surfaceType)';
}


}

/// @nodoc
abstract mixin class _$SaveRetouchedRouteRequestCopyWith<$Res> implements $SaveRetouchedRouteRequestCopyWith<$Res> {
  factory _$SaveRetouchedRouteRequestCopyWith(_SaveRetouchedRouteRequest value, $Res Function(_SaveRetouchedRouteRequest) _then) = __$SaveRetouchedRouteRequestCopyWithImpl;
@override @useResult
$Res call({
 RouteRetouchRequest retouch, String fingerprint, String name, String? visibility, String? surfaceType
});


@override $RouteRetouchRequestCopyWith<$Res> get retouch;

}
/// @nodoc
class __$SaveRetouchedRouteRequestCopyWithImpl<$Res>
    implements _$SaveRetouchedRouteRequestCopyWith<$Res> {
  __$SaveRetouchedRouteRequestCopyWithImpl(this._self, this._then);

  final _SaveRetouchedRouteRequest _self;
  final $Res Function(_SaveRetouchedRouteRequest) _then;

/// Create a copy of SaveRetouchedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? retouch = null,Object? fingerprint = null,Object? name = null,Object? visibility = freezed,Object? surfaceType = freezed,}) {
  return _then(_SaveRetouchedRouteRequest(
retouch: null == retouch ? _self.retouch : retouch // ignore: cast_nullable_to_non_nullable
as RouteRetouchRequest,fingerprint: null == fingerprint ? _self.fingerprint : fingerprint // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,visibility: freezed == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String?,surfaceType: freezed == surfaceType ? _self.surfaceType : surfaceType // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

/// Create a copy of SaveRetouchedRouteRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteRetouchRequestCopyWith<$Res> get retouch {
  
  return $RouteRetouchRequestCopyWith<$Res>(_self.retouch, (value) {
    return _then(_self.copyWith(retouch: value));
  });
}
}

// dart format on
