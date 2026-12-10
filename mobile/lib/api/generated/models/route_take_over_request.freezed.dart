// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_take_over_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteTakeOverRequest {

/// Slug of the route the new route is the realigned copy of
 String get fromRouteSlug;/// Metres of the source route the copy keeps: the shared length of every variant taken over is capped at it.
 double get keptM;/// Slugs of the variants to take over, at most 50
 List<String> get variantSlugs;
/// Create a copy of RouteTakeOverRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteTakeOverRequestCopyWith<RouteTakeOverRequest> get copyWith => _$RouteTakeOverRequestCopyWithImpl<RouteTakeOverRequest>(this as RouteTakeOverRequest, _$identity);

  /// Serializes this RouteTakeOverRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteTakeOverRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteTakeOverRequest&&(identical(other.fromRouteSlug, _this.fromRouteSlug) || other.fromRouteSlug == _this.fromRouteSlug)&&(identical(other.keptM, _this.keptM) || other.keptM == _this.keptM)&&const DeepCollectionEquality().equals(other.variantSlugs, _this.variantSlugs));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteTakeOverRequest;
  return Object.hash(runtimeType,_this.fromRouteSlug,_this.keptM,const DeepCollectionEquality().hash(_this.variantSlugs));
}

@override
String toString() {
  final _this = this as RouteTakeOverRequest;
  return 'RouteTakeOverRequest(fromRouteSlug: ${_this.fromRouteSlug}, keptM: ${_this.keptM}, variantSlugs: ${_this.variantSlugs})';
}


}

/// @nodoc
abstract mixin class $RouteTakeOverRequestCopyWith<$Res>  {
  factory $RouteTakeOverRequestCopyWith(RouteTakeOverRequest value, $Res Function(RouteTakeOverRequest) _then) = _$RouteTakeOverRequestCopyWithImpl;
@useResult
$Res call({
 String fromRouteSlug, double keptM, List<String> variantSlugs
});




}
/// @nodoc
class _$RouteTakeOverRequestCopyWithImpl<$Res>
    implements $RouteTakeOverRequestCopyWith<$Res> {
  _$RouteTakeOverRequestCopyWithImpl(this._self, this._then);

  final RouteTakeOverRequest _self;
  final $Res Function(RouteTakeOverRequest) _then;

/// Create a copy of RouteTakeOverRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? fromRouteSlug = null,Object? keptM = null,Object? variantSlugs = null,}) {
  return _then(RouteTakeOverRequest(
fromRouteSlug: null == fromRouteSlug ? _self.fromRouteSlug : fromRouteSlug // ignore: cast_nullable_to_non_nullable
as String,keptM: null == keptM ? _self.keptM : keptM // ignore: cast_nullable_to_non_nullable
as double,variantSlugs: null == variantSlugs ? _self.variantSlugs : variantSlugs // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteTakeOverRequest].
extension RouteTakeOverRequestPatterns on RouteTakeOverRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteTakeOverRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteTakeOverRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteTakeOverRequest value)  $default,){
final _that = this;
switch (_that) {
case _RouteTakeOverRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteTakeOverRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RouteTakeOverRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String fromRouteSlug,  double keptM,  List<String> variantSlugs)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteTakeOverRequest() when $default != null:
return $default(_that.fromRouteSlug,_that.keptM,_that.variantSlugs);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String fromRouteSlug,  double keptM,  List<String> variantSlugs)  $default,) {final _that = this;
switch (_that) {
case _RouteTakeOverRequest():
return $default(_that.fromRouteSlug,_that.keptM,_that.variantSlugs);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String fromRouteSlug,  double keptM,  List<String> variantSlugs)?  $default,) {final _that = this;
switch (_that) {
case _RouteTakeOverRequest() when $default != null:
return $default(_that.fromRouteSlug,_that.keptM,_that.variantSlugs);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteTakeOverRequest implements RouteTakeOverRequest {
  const _RouteTakeOverRequest({required this.fromRouteSlug, required this.keptM, required  List<String> variantSlugs}): _variantSlugs = variantSlugs;
  factory _RouteTakeOverRequest.fromJson(Map<String, dynamic> json) => _$RouteTakeOverRequestFromJson(json);

/// Slug of the route the new route is the realigned copy of
@override final  String fromRouteSlug;
/// Metres of the source route the copy keeps: the shared length of every variant taken over is capped at it.
@override final  double keptM;
/// Slugs of the variants to take over, at most 50
 final  List<String> _variantSlugs;
/// Slugs of the variants to take over, at most 50
@override List<String> get variantSlugs {
  if (_variantSlugs is EqualUnmodifiableListView) return _variantSlugs;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_variantSlugs);
}


/// Create a copy of RouteTakeOverRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteTakeOverRequestCopyWith<_RouteTakeOverRequest> get copyWith => __$RouteTakeOverRequestCopyWithImpl<_RouteTakeOverRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteTakeOverRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteTakeOverRequest&&(identical(other.fromRouteSlug, fromRouteSlug) || other.fromRouteSlug == fromRouteSlug)&&(identical(other.keptM, keptM) || other.keptM == keptM)&&const DeepCollectionEquality().equals(other.variantSlugs, _variantSlugs));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,fromRouteSlug,keptM,const DeepCollectionEquality().hash(_variantSlugs));
}

@override
String toString() {
    return 'RouteTakeOverRequest(fromRouteSlug: $fromRouteSlug, keptM: $keptM, variantSlugs: $variantSlugs)';
}


}

/// @nodoc
abstract mixin class _$RouteTakeOverRequestCopyWith<$Res> implements $RouteTakeOverRequestCopyWith<$Res> {
  factory _$RouteTakeOverRequestCopyWith(_RouteTakeOverRequest value, $Res Function(_RouteTakeOverRequest) _then) = __$RouteTakeOverRequestCopyWithImpl;
@override @useResult
$Res call({
 String fromRouteSlug, double keptM, List<String> variantSlugs
});




}
/// @nodoc
class __$RouteTakeOverRequestCopyWithImpl<$Res>
    implements _$RouteTakeOverRequestCopyWith<$Res> {
  __$RouteTakeOverRequestCopyWithImpl(this._self, this._then);

  final _RouteTakeOverRequest _self;
  final $Res Function(_RouteTakeOverRequest) _then;

/// Create a copy of RouteTakeOverRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? fromRouteSlug = null,Object? keptM = null,Object? variantSlugs = null,}) {
  return _then(_RouteTakeOverRequest(
fromRouteSlug: null == fromRouteSlug ? _self.fromRouteSlug : fromRouteSlug // ignore: cast_nullable_to_non_nullable
as String,keptM: null == keptM ? _self.keptM : keptM // ignore: cast_nullable_to_non_nullable
as double,variantSlugs: null == variantSlugs ? _self._variantSlugs : variantSlugs // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}


}

// dart format on
