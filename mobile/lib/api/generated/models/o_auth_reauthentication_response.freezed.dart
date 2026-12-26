// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'o_auth_reauthentication_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$OAuthReauthenticationResponse {

/// Opaque value to send back once signed in again, as reauthentication of GET and POST /api/oauth/authorize
 String get ticket;/// Seconds the ticket is good for
 int get expiresIn;
/// Create a copy of OAuthReauthenticationResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$OAuthReauthenticationResponseCopyWith<OAuthReauthenticationResponse> get copyWith => _$OAuthReauthenticationResponseCopyWithImpl<OAuthReauthenticationResponse>(this as OAuthReauthenticationResponse, _$identity);

  /// Serializes this OAuthReauthenticationResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as OAuthReauthenticationResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is OAuthReauthenticationResponse&&(identical(other.ticket, _this.ticket) || other.ticket == _this.ticket)&&(identical(other.expiresIn, _this.expiresIn) || other.expiresIn == _this.expiresIn));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as OAuthReauthenticationResponse;
  return Object.hash(runtimeType,_this.ticket,_this.expiresIn);
}

@override
String toString() {
  final _this = this as OAuthReauthenticationResponse;
  return 'OAuthReauthenticationResponse(ticket: ${_this.ticket}, expiresIn: ${_this.expiresIn})';
}


}

/// @nodoc
abstract mixin class $OAuthReauthenticationResponseCopyWith<$Res>  {
  factory $OAuthReauthenticationResponseCopyWith(OAuthReauthenticationResponse value, $Res Function(OAuthReauthenticationResponse) _then) = _$OAuthReauthenticationResponseCopyWithImpl;
@useResult
$Res call({
 String ticket, int expiresIn
});




}
/// @nodoc
class _$OAuthReauthenticationResponseCopyWithImpl<$Res>
    implements $OAuthReauthenticationResponseCopyWith<$Res> {
  _$OAuthReauthenticationResponseCopyWithImpl(this._self, this._then);

  final OAuthReauthenticationResponse _self;
  final $Res Function(OAuthReauthenticationResponse) _then;

/// Create a copy of OAuthReauthenticationResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? ticket = null,Object? expiresIn = null,}) {
  return _then(OAuthReauthenticationResponse(
ticket: null == ticket ? _self.ticket : ticket // ignore: cast_nullable_to_non_nullable
as String,expiresIn: null == expiresIn ? _self.expiresIn : expiresIn // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [OAuthReauthenticationResponse].
extension OAuthReauthenticationResponsePatterns on OAuthReauthenticationResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _OAuthReauthenticationResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _OAuthReauthenticationResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _OAuthReauthenticationResponse value)  $default,){
final _that = this;
switch (_that) {
case _OAuthReauthenticationResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _OAuthReauthenticationResponse value)?  $default,){
final _that = this;
switch (_that) {
case _OAuthReauthenticationResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String ticket,  int expiresIn)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _OAuthReauthenticationResponse() when $default != null:
return $default(_that.ticket,_that.expiresIn);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String ticket,  int expiresIn)  $default,) {final _that = this;
switch (_that) {
case _OAuthReauthenticationResponse():
return $default(_that.ticket,_that.expiresIn);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String ticket,  int expiresIn)?  $default,) {final _that = this;
switch (_that) {
case _OAuthReauthenticationResponse() when $default != null:
return $default(_that.ticket,_that.expiresIn);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _OAuthReauthenticationResponse implements OAuthReauthenticationResponse {
  const _OAuthReauthenticationResponse({required this.ticket, required this.expiresIn});
  factory _OAuthReauthenticationResponse.fromJson(Map<String, dynamic> json) => _$OAuthReauthenticationResponseFromJson(json);

/// Opaque value to send back once signed in again, as reauthentication of GET and POST /api/oauth/authorize
@override final  String ticket;
/// Seconds the ticket is good for
@override final  int expiresIn;

/// Create a copy of OAuthReauthenticationResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$OAuthReauthenticationResponseCopyWith<_OAuthReauthenticationResponse> get copyWith => __$OAuthReauthenticationResponseCopyWithImpl<_OAuthReauthenticationResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$OAuthReauthenticationResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _OAuthReauthenticationResponse&&(identical(other.ticket, ticket) || other.ticket == ticket)&&(identical(other.expiresIn, expiresIn) || other.expiresIn == expiresIn));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,ticket,expiresIn);
}

@override
String toString() {
    return 'OAuthReauthenticationResponse(ticket: $ticket, expiresIn: $expiresIn)';
}


}

/// @nodoc
abstract mixin class _$OAuthReauthenticationResponseCopyWith<$Res> implements $OAuthReauthenticationResponseCopyWith<$Res> {
  factory _$OAuthReauthenticationResponseCopyWith(_OAuthReauthenticationResponse value, $Res Function(_OAuthReauthenticationResponse) _then) = __$OAuthReauthenticationResponseCopyWithImpl;
@override @useResult
$Res call({
 String ticket, int expiresIn
});




}
/// @nodoc
class __$OAuthReauthenticationResponseCopyWithImpl<$Res>
    implements _$OAuthReauthenticationResponseCopyWith<$Res> {
  __$OAuthReauthenticationResponseCopyWithImpl(this._self, this._then);

  final _OAuthReauthenticationResponse _self;
  final $Res Function(_OAuthReauthenticationResponse) _then;

/// Create a copy of OAuthReauthenticationResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? ticket = null,Object? expiresIn = null,}) {
  return _then(_OAuthReauthenticationResponse(
ticket: null == ticket ? _self.ticket : ticket // ignore: cast_nullable_to_non_nullable
as String,expiresIn: null == expiresIn ? _self.expiresIn : expiresIn // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
