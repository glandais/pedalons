// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'gps_complete_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$GpsCompleteRequest {

/// Authorization code the OAuth callback handed to the app
 String get code;/// OAuth state the callback handed to the app
 String get state;
/// Create a copy of GpsCompleteRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$GpsCompleteRequestCopyWith<GpsCompleteRequest> get copyWith => _$GpsCompleteRequestCopyWithImpl<GpsCompleteRequest>(this as GpsCompleteRequest, _$identity);

  /// Serializes this GpsCompleteRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as GpsCompleteRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is GpsCompleteRequest&&(identical(other.code, _this.code) || other.code == _this.code)&&(identical(other.state, _this.state) || other.state == _this.state));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as GpsCompleteRequest;
  return Object.hash(runtimeType,_this.code,_this.state);
}

@override
String toString() {
  final _this = this as GpsCompleteRequest;
  return 'GpsCompleteRequest(code: ${_this.code}, state: ${_this.state})';
}


}

/// @nodoc
abstract mixin class $GpsCompleteRequestCopyWith<$Res>  {
  factory $GpsCompleteRequestCopyWith(GpsCompleteRequest value, $Res Function(GpsCompleteRequest) _then) = _$GpsCompleteRequestCopyWithImpl;
@useResult
$Res call({
 String code, String state
});




}
/// @nodoc
class _$GpsCompleteRequestCopyWithImpl<$Res>
    implements $GpsCompleteRequestCopyWith<$Res> {
  _$GpsCompleteRequestCopyWithImpl(this._self, this._then);

  final GpsCompleteRequest _self;
  final $Res Function(GpsCompleteRequest) _then;

/// Create a copy of GpsCompleteRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? code = null,Object? state = null,}) {
  return _then(GpsCompleteRequest(
code: null == code ? _self.code : code // ignore: cast_nullable_to_non_nullable
as String,state: null == state ? _self.state : state // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [GpsCompleteRequest].
extension GpsCompleteRequestPatterns on GpsCompleteRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _GpsCompleteRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _GpsCompleteRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _GpsCompleteRequest value)  $default,){
final _that = this;
switch (_that) {
case _GpsCompleteRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _GpsCompleteRequest value)?  $default,){
final _that = this;
switch (_that) {
case _GpsCompleteRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String code,  String state)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _GpsCompleteRequest() when $default != null:
return $default(_that.code,_that.state);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String code,  String state)  $default,) {final _that = this;
switch (_that) {
case _GpsCompleteRequest():
return $default(_that.code,_that.state);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String code,  String state)?  $default,) {final _that = this;
switch (_that) {
case _GpsCompleteRequest() when $default != null:
return $default(_that.code,_that.state);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _GpsCompleteRequest implements GpsCompleteRequest {
  const _GpsCompleteRequest({required this.code, required this.state});
  factory _GpsCompleteRequest.fromJson(Map<String, dynamic> json) => _$GpsCompleteRequestFromJson(json);

/// Authorization code the OAuth callback handed to the app
@override final  String code;
/// OAuth state the callback handed to the app
@override final  String state;

/// Create a copy of GpsCompleteRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$GpsCompleteRequestCopyWith<_GpsCompleteRequest> get copyWith => __$GpsCompleteRequestCopyWithImpl<_GpsCompleteRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$GpsCompleteRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _GpsCompleteRequest&&(identical(other.code, code) || other.code == code)&&(identical(other.state, state) || other.state == state));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,code,state);
}

@override
String toString() {
    return 'GpsCompleteRequest(code: $code, state: $state)';
}


}

/// @nodoc
abstract mixin class _$GpsCompleteRequestCopyWith<$Res> implements $GpsCompleteRequestCopyWith<$Res> {
  factory _$GpsCompleteRequestCopyWith(_GpsCompleteRequest value, $Res Function(_GpsCompleteRequest) _then) = __$GpsCompleteRequestCopyWithImpl;
@override @useResult
$Res call({
 String code, String state
});




}
/// @nodoc
class __$GpsCompleteRequestCopyWithImpl<$Res>
    implements _$GpsCompleteRequestCopyWith<$Res> {
  __$GpsCompleteRequestCopyWithImpl(this._self, this._then);

  final _GpsCompleteRequest _self;
  final $Res Function(_GpsCompleteRequest) _then;

/// Create a copy of GpsCompleteRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? code = null,Object? state = null,}) {
  return _then(_GpsCompleteRequest(
code: null == code ? _self.code : code // ignore: cast_nullable_to_non_nullable
as String,state: null == state ? _self.state : state // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
