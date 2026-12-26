// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'o_auth_reauthentication_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$OAuthReauthenticationRequest {

/// client_id of the request
 String get clientId;/// redirect_uri of the request
 String get redirectUri;/// code_challenge of the request
 String get codeChallenge;/// state of the request, absent when it has none
 String? get state;/// scope of the request, absent when it has none
 String? get scope;/// nonce of the request, absent when it has none
 String? get nonce;/// resource of the request, absent when it has none
 String? get resource;
/// Create a copy of OAuthReauthenticationRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$OAuthReauthenticationRequestCopyWith<OAuthReauthenticationRequest> get copyWith => _$OAuthReauthenticationRequestCopyWithImpl<OAuthReauthenticationRequest>(this as OAuthReauthenticationRequest, _$identity);

  /// Serializes this OAuthReauthenticationRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as OAuthReauthenticationRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is OAuthReauthenticationRequest&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.redirectUri, _this.redirectUri) || other.redirectUri == _this.redirectUri)&&(identical(other.codeChallenge, _this.codeChallenge) || other.codeChallenge == _this.codeChallenge)&&(identical(other.state, _this.state) || other.state == _this.state)&&(identical(other.scope, _this.scope) || other.scope == _this.scope)&&(identical(other.nonce, _this.nonce) || other.nonce == _this.nonce)&&(identical(other.resource, _this.resource) || other.resource == _this.resource));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as OAuthReauthenticationRequest;
  return Object.hash(runtimeType,_this.clientId,_this.redirectUri,_this.codeChallenge,_this.state,_this.scope,_this.nonce,_this.resource);
}

@override
String toString() {
  final _this = this as OAuthReauthenticationRequest;
  return 'OAuthReauthenticationRequest(clientId: ${_this.clientId}, redirectUri: ${_this.redirectUri}, codeChallenge: ${_this.codeChallenge}, state: ${_this.state}, scope: ${_this.scope}, nonce: ${_this.nonce}, resource: ${_this.resource})';
}


}

/// @nodoc
abstract mixin class $OAuthReauthenticationRequestCopyWith<$Res>  {
  factory $OAuthReauthenticationRequestCopyWith(OAuthReauthenticationRequest value, $Res Function(OAuthReauthenticationRequest) _then) = _$OAuthReauthenticationRequestCopyWithImpl;
@useResult
$Res call({
 String clientId, String redirectUri, String codeChallenge, String? state, String? scope, String? nonce, String? resource
});




}
/// @nodoc
class _$OAuthReauthenticationRequestCopyWithImpl<$Res>
    implements $OAuthReauthenticationRequestCopyWith<$Res> {
  _$OAuthReauthenticationRequestCopyWithImpl(this._self, this._then);

  final OAuthReauthenticationRequest _self;
  final $Res Function(OAuthReauthenticationRequest) _then;

/// Create a copy of OAuthReauthenticationRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? clientId = null,Object? redirectUri = null,Object? codeChallenge = null,Object? state = freezed,Object? scope = freezed,Object? nonce = freezed,Object? resource = freezed,}) {
  return _then(OAuthReauthenticationRequest(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,redirectUri: null == redirectUri ? _self.redirectUri : redirectUri // ignore: cast_nullable_to_non_nullable
as String,codeChallenge: null == codeChallenge ? _self.codeChallenge : codeChallenge // ignore: cast_nullable_to_non_nullable
as String,state: freezed == state ? _self.state : state // ignore: cast_nullable_to_non_nullable
as String?,scope: freezed == scope ? _self.scope : scope // ignore: cast_nullable_to_non_nullable
as String?,nonce: freezed == nonce ? _self.nonce : nonce // ignore: cast_nullable_to_non_nullable
as String?,resource: freezed == resource ? _self.resource : resource // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [OAuthReauthenticationRequest].
extension OAuthReauthenticationRequestPatterns on OAuthReauthenticationRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _OAuthReauthenticationRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _OAuthReauthenticationRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _OAuthReauthenticationRequest value)  $default,){
final _that = this;
switch (_that) {
case _OAuthReauthenticationRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _OAuthReauthenticationRequest value)?  $default,){
final _that = this;
switch (_that) {
case _OAuthReauthenticationRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String clientId,  String redirectUri,  String codeChallenge,  String? state,  String? scope,  String? nonce,  String? resource)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _OAuthReauthenticationRequest() when $default != null:
return $default(_that.clientId,_that.redirectUri,_that.codeChallenge,_that.state,_that.scope,_that.nonce,_that.resource);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String clientId,  String redirectUri,  String codeChallenge,  String? state,  String? scope,  String? nonce,  String? resource)  $default,) {final _that = this;
switch (_that) {
case _OAuthReauthenticationRequest():
return $default(_that.clientId,_that.redirectUri,_that.codeChallenge,_that.state,_that.scope,_that.nonce,_that.resource);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String clientId,  String redirectUri,  String codeChallenge,  String? state,  String? scope,  String? nonce,  String? resource)?  $default,) {final _that = this;
switch (_that) {
case _OAuthReauthenticationRequest() when $default != null:
return $default(_that.clientId,_that.redirectUri,_that.codeChallenge,_that.state,_that.scope,_that.nonce,_that.resource);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _OAuthReauthenticationRequest implements OAuthReauthenticationRequest {
  const _OAuthReauthenticationRequest({required this.clientId, required this.redirectUri, required this.codeChallenge, this.state, this.scope, this.nonce, this.resource});
  factory _OAuthReauthenticationRequest.fromJson(Map<String, dynamic> json) => _$OAuthReauthenticationRequestFromJson(json);

/// client_id of the request
@override final  String clientId;
/// redirect_uri of the request
@override final  String redirectUri;
/// code_challenge of the request
@override final  String codeChallenge;
/// state of the request, absent when it has none
@override final  String? state;
/// scope of the request, absent when it has none
@override final  String? scope;
/// nonce of the request, absent when it has none
@override final  String? nonce;
/// resource of the request, absent when it has none
@override final  String? resource;

/// Create a copy of OAuthReauthenticationRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$OAuthReauthenticationRequestCopyWith<_OAuthReauthenticationRequest> get copyWith => __$OAuthReauthenticationRequestCopyWithImpl<_OAuthReauthenticationRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$OAuthReauthenticationRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _OAuthReauthenticationRequest&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.redirectUri, redirectUri) || other.redirectUri == redirectUri)&&(identical(other.codeChallenge, codeChallenge) || other.codeChallenge == codeChallenge)&&(identical(other.state, state) || other.state == state)&&(identical(other.scope, scope) || other.scope == scope)&&(identical(other.nonce, nonce) || other.nonce == nonce)&&(identical(other.resource, resource) || other.resource == resource));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,clientId,redirectUri,codeChallenge,state,scope,nonce,resource);
}

@override
String toString() {
    return 'OAuthReauthenticationRequest(clientId: $clientId, redirectUri: $redirectUri, codeChallenge: $codeChallenge, state: $state, scope: $scope, nonce: $nonce, resource: $resource)';
}


}

/// @nodoc
abstract mixin class _$OAuthReauthenticationRequestCopyWith<$Res> implements $OAuthReauthenticationRequestCopyWith<$Res> {
  factory _$OAuthReauthenticationRequestCopyWith(_OAuthReauthenticationRequest value, $Res Function(_OAuthReauthenticationRequest) _then) = __$OAuthReauthenticationRequestCopyWithImpl;
@override @useResult
$Res call({
 String clientId, String redirectUri, String codeChallenge, String? state, String? scope, String? nonce, String? resource
});




}
/// @nodoc
class __$OAuthReauthenticationRequestCopyWithImpl<$Res>
    implements _$OAuthReauthenticationRequestCopyWith<$Res> {
  __$OAuthReauthenticationRequestCopyWithImpl(this._self, this._then);

  final _OAuthReauthenticationRequest _self;
  final $Res Function(_OAuthReauthenticationRequest) _then;

/// Create a copy of OAuthReauthenticationRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? clientId = null,Object? redirectUri = null,Object? codeChallenge = null,Object? state = freezed,Object? scope = freezed,Object? nonce = freezed,Object? resource = freezed,}) {
  return _then(_OAuthReauthenticationRequest(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,redirectUri: null == redirectUri ? _self.redirectUri : redirectUri // ignore: cast_nullable_to_non_nullable
as String,codeChallenge: null == codeChallenge ? _self.codeChallenge : codeChallenge // ignore: cast_nullable_to_non_nullable
as String,state: freezed == state ? _self.state : state // ignore: cast_nullable_to_non_nullable
as String?,scope: freezed == scope ? _self.scope : scope // ignore: cast_nullable_to_non_nullable
as String?,nonce: freezed == nonce ? _self.nonce : nonce // ignore: cast_nullable_to_non_nullable
as String?,resource: freezed == resource ? _self.resource : resource // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
