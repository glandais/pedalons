// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'oauth_revoke_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$OauthRevokeRequest {

 String? get token;@JsonKey(name: 'token_type_hint') String? get tokenTypeHint;@JsonKey(name: 'client_id') String? get clientId;
/// Create a copy of OauthRevokeRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$OauthRevokeRequestCopyWith<OauthRevokeRequest> get copyWith => _$OauthRevokeRequestCopyWithImpl<OauthRevokeRequest>(this as OauthRevokeRequest, _$identity);

  /// Serializes this OauthRevokeRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as OauthRevokeRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is OauthRevokeRequest&&(identical(other.token, _this.token) || other.token == _this.token)&&(identical(other.tokenTypeHint, _this.tokenTypeHint) || other.tokenTypeHint == _this.tokenTypeHint)&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as OauthRevokeRequest;
  return Object.hash(runtimeType,_this.token,_this.tokenTypeHint,_this.clientId);
}

@override
String toString() {
  final _this = this as OauthRevokeRequest;
  return 'OauthRevokeRequest(token: ${_this.token}, tokenTypeHint: ${_this.tokenTypeHint}, clientId: ${_this.clientId})';
}


}

/// @nodoc
abstract mixin class $OauthRevokeRequestCopyWith<$Res>  {
  factory $OauthRevokeRequestCopyWith(OauthRevokeRequest value, $Res Function(OauthRevokeRequest) _then) = _$OauthRevokeRequestCopyWithImpl;
@useResult
$Res call({
 String? token,@JsonKey(name: 'token_type_hint') String? tokenTypeHint,@JsonKey(name: 'client_id') String? clientId
});




}
/// @nodoc
class _$OauthRevokeRequestCopyWithImpl<$Res>
    implements $OauthRevokeRequestCopyWith<$Res> {
  _$OauthRevokeRequestCopyWithImpl(this._self, this._then);

  final OauthRevokeRequest _self;
  final $Res Function(OauthRevokeRequest) _then;

/// Create a copy of OauthRevokeRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? token = freezed,Object? tokenTypeHint = freezed,Object? clientId = freezed,}) {
  return _then(OauthRevokeRequest(
token: freezed == token ? _self.token : token // ignore: cast_nullable_to_non_nullable
as String?,tokenTypeHint: freezed == tokenTypeHint ? _self.tokenTypeHint : tokenTypeHint // ignore: cast_nullable_to_non_nullable
as String?,clientId: freezed == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [OauthRevokeRequest].
extension OauthRevokeRequestPatterns on OauthRevokeRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _OauthRevokeRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _OauthRevokeRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _OauthRevokeRequest value)  $default,){
final _that = this;
switch (_that) {
case _OauthRevokeRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _OauthRevokeRequest value)?  $default,){
final _that = this;
switch (_that) {
case _OauthRevokeRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String? token, @JsonKey(name: 'token_type_hint')  String? tokenTypeHint, @JsonKey(name: 'client_id')  String? clientId)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _OauthRevokeRequest() when $default != null:
return $default(_that.token,_that.tokenTypeHint,_that.clientId);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String? token, @JsonKey(name: 'token_type_hint')  String? tokenTypeHint, @JsonKey(name: 'client_id')  String? clientId)  $default,) {final _that = this;
switch (_that) {
case _OauthRevokeRequest():
return $default(_that.token,_that.tokenTypeHint,_that.clientId);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String? token, @JsonKey(name: 'token_type_hint')  String? tokenTypeHint, @JsonKey(name: 'client_id')  String? clientId)?  $default,) {final _that = this;
switch (_that) {
case _OauthRevokeRequest() when $default != null:
return $default(_that.token,_that.tokenTypeHint,_that.clientId);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _OauthRevokeRequest implements OauthRevokeRequest {
  const _OauthRevokeRequest({this.token, @JsonKey(name: 'token_type_hint') this.tokenTypeHint, @JsonKey(name: 'client_id') this.clientId});
  factory _OauthRevokeRequest.fromJson(Map<String, dynamic> json) => _$OauthRevokeRequestFromJson(json);

@override final  String? token;
@override@JsonKey(name: 'token_type_hint') final  String? tokenTypeHint;
@override@JsonKey(name: 'client_id') final  String? clientId;

/// Create a copy of OauthRevokeRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$OauthRevokeRequestCopyWith<_OauthRevokeRequest> get copyWith => __$OauthRevokeRequestCopyWithImpl<_OauthRevokeRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$OauthRevokeRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _OauthRevokeRequest&&(identical(other.token, token) || other.token == token)&&(identical(other.tokenTypeHint, tokenTypeHint) || other.tokenTypeHint == tokenTypeHint)&&(identical(other.clientId, clientId) || other.clientId == clientId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,token,tokenTypeHint,clientId);
}

@override
String toString() {
    return 'OauthRevokeRequest(token: $token, tokenTypeHint: $tokenTypeHint, clientId: $clientId)';
}


}

/// @nodoc
abstract mixin class _$OauthRevokeRequestCopyWith<$Res> implements $OauthRevokeRequestCopyWith<$Res> {
  factory _$OauthRevokeRequestCopyWith(_OauthRevokeRequest value, $Res Function(_OauthRevokeRequest) _then) = __$OauthRevokeRequestCopyWithImpl;
@override @useResult
$Res call({
 String? token,@JsonKey(name: 'token_type_hint') String? tokenTypeHint,@JsonKey(name: 'client_id') String? clientId
});




}
/// @nodoc
class __$OauthRevokeRequestCopyWithImpl<$Res>
    implements _$OauthRevokeRequestCopyWith<$Res> {
  __$OauthRevokeRequestCopyWithImpl(this._self, this._then);

  final _OauthRevokeRequest _self;
  final $Res Function(_OauthRevokeRequest) _then;

/// Create a copy of OauthRevokeRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? token = freezed,Object? tokenTypeHint = freezed,Object? clientId = freezed,}) {
  return _then(_OauthRevokeRequest(
token: freezed == token ? _self.token : token // ignore: cast_nullable_to_non_nullable
as String?,tokenTypeHint: freezed == tokenTypeHint ? _self.tokenTypeHint : tokenTypeHint // ignore: cast_nullable_to_non_nullable
as String?,clientId: freezed == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
