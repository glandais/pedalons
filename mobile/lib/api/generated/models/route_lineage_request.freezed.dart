// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_lineage_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteLineageRequest {

/// Slug of the parent route, in the same team
 String get parentSlug;/// Metres the variant shares with its parent, 0 or more. Read back capped at the variant's distance, which is not known when it is written.
 double get sharedM;
/// Create a copy of RouteLineageRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteLineageRequestCopyWith<RouteLineageRequest> get copyWith => _$RouteLineageRequestCopyWithImpl<RouteLineageRequest>(this as RouteLineageRequest, _$identity);

  /// Serializes this RouteLineageRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteLineageRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteLineageRequest&&(identical(other.parentSlug, _this.parentSlug) || other.parentSlug == _this.parentSlug)&&(identical(other.sharedM, _this.sharedM) || other.sharedM == _this.sharedM));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteLineageRequest;
  return Object.hash(runtimeType,_this.parentSlug,_this.sharedM);
}

@override
String toString() {
  final _this = this as RouteLineageRequest;
  return 'RouteLineageRequest(parentSlug: ${_this.parentSlug}, sharedM: ${_this.sharedM})';
}


}

/// @nodoc
abstract mixin class $RouteLineageRequestCopyWith<$Res>  {
  factory $RouteLineageRequestCopyWith(RouteLineageRequest value, $Res Function(RouteLineageRequest) _then) = _$RouteLineageRequestCopyWithImpl;
@useResult
$Res call({
 String parentSlug, double sharedM
});




}
/// @nodoc
class _$RouteLineageRequestCopyWithImpl<$Res>
    implements $RouteLineageRequestCopyWith<$Res> {
  _$RouteLineageRequestCopyWithImpl(this._self, this._then);

  final RouteLineageRequest _self;
  final $Res Function(RouteLineageRequest) _then;

/// Create a copy of RouteLineageRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? parentSlug = null,Object? sharedM = null,}) {
  return _then(RouteLineageRequest(
parentSlug: null == parentSlug ? _self.parentSlug : parentSlug // ignore: cast_nullable_to_non_nullable
as String,sharedM: null == sharedM ? _self.sharedM : sharedM // ignore: cast_nullable_to_non_nullable
as double,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteLineageRequest].
extension RouteLineageRequestPatterns on RouteLineageRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteLineageRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteLineageRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteLineageRequest value)  $default,){
final _that = this;
switch (_that) {
case _RouteLineageRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteLineageRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RouteLineageRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String parentSlug,  double sharedM)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteLineageRequest() when $default != null:
return $default(_that.parentSlug,_that.sharedM);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String parentSlug,  double sharedM)  $default,) {final _that = this;
switch (_that) {
case _RouteLineageRequest():
return $default(_that.parentSlug,_that.sharedM);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String parentSlug,  double sharedM)?  $default,) {final _that = this;
switch (_that) {
case _RouteLineageRequest() when $default != null:
return $default(_that.parentSlug,_that.sharedM);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteLineageRequest implements RouteLineageRequest {
  const _RouteLineageRequest({required this.parentSlug, required this.sharedM});
  factory _RouteLineageRequest.fromJson(Map<String, dynamic> json) => _$RouteLineageRequestFromJson(json);

/// Slug of the parent route, in the same team
@override final  String parentSlug;
/// Metres the variant shares with its parent, 0 or more. Read back capped at the variant's distance, which is not known when it is written.
@override final  double sharedM;

/// Create a copy of RouteLineageRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteLineageRequestCopyWith<_RouteLineageRequest> get copyWith => __$RouteLineageRequestCopyWithImpl<_RouteLineageRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteLineageRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteLineageRequest&&(identical(other.parentSlug, parentSlug) || other.parentSlug == parentSlug)&&(identical(other.sharedM, sharedM) || other.sharedM == sharedM));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,parentSlug,sharedM);
}

@override
String toString() {
    return 'RouteLineageRequest(parentSlug: $parentSlug, sharedM: $sharedM)';
}


}

/// @nodoc
abstract mixin class _$RouteLineageRequestCopyWith<$Res> implements $RouteLineageRequestCopyWith<$Res> {
  factory _$RouteLineageRequestCopyWith(_RouteLineageRequest value, $Res Function(_RouteLineageRequest) _then) = __$RouteLineageRequestCopyWithImpl;
@override @useResult
$Res call({
 String parentSlug, double sharedM
});




}
/// @nodoc
class __$RouteLineageRequestCopyWithImpl<$Res>
    implements _$RouteLineageRequestCopyWith<$Res> {
  __$RouteLineageRequestCopyWithImpl(this._self, this._then);

  final _RouteLineageRequest _self;
  final $Res Function(_RouteLineageRequest) _then;

/// Create a copy of RouteLineageRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? parentSlug = null,Object? sharedM = null,}) {
  return _then(_RouteLineageRequest(
parentSlug: null == parentSlug ? _self.parentSlug : parentSlug // ignore: cast_nullable_to_non_nullable
as String,sharedM: null == sharedM ? _self.sharedM : sharedM // ignore: cast_nullable_to_non_nullable
as double,
  ));
}


}

// dart format on
