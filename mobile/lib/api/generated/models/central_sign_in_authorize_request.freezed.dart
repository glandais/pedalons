// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'central_sign_in_authorize_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$CentralSignInAuthorizeRequest {

/// alias:<id>, from the request
 String get clientId; String get state; String get codeChallenge;/// S256
 String get codeChallengeMethod;
/// Create a copy of CentralSignInAuthorizeRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$CentralSignInAuthorizeRequestCopyWith<CentralSignInAuthorizeRequest> get copyWith => _$CentralSignInAuthorizeRequestCopyWithImpl<CentralSignInAuthorizeRequest>(this as CentralSignInAuthorizeRequest, _$identity);

  /// Serializes this CentralSignInAuthorizeRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as CentralSignInAuthorizeRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is CentralSignInAuthorizeRequest&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.state, _this.state) || other.state == _this.state)&&(identical(other.codeChallenge, _this.codeChallenge) || other.codeChallenge == _this.codeChallenge)&&(identical(other.codeChallengeMethod, _this.codeChallengeMethod) || other.codeChallengeMethod == _this.codeChallengeMethod));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as CentralSignInAuthorizeRequest;
  return Object.hash(runtimeType,_this.clientId,_this.state,_this.codeChallenge,_this.codeChallengeMethod);
}

@override
String toString() {
  final _this = this as CentralSignInAuthorizeRequest;
  return 'CentralSignInAuthorizeRequest(clientId: ${_this.clientId}, state: ${_this.state}, codeChallenge: ${_this.codeChallenge}, codeChallengeMethod: ${_this.codeChallengeMethod})';
}


}

/// @nodoc
abstract mixin class $CentralSignInAuthorizeRequestCopyWith<$Res>  {
  factory $CentralSignInAuthorizeRequestCopyWith(CentralSignInAuthorizeRequest value, $Res Function(CentralSignInAuthorizeRequest) _then) = _$CentralSignInAuthorizeRequestCopyWithImpl;
@useResult
$Res call({
 String clientId, String state, String codeChallenge, String codeChallengeMethod
});




}
/// @nodoc
class _$CentralSignInAuthorizeRequestCopyWithImpl<$Res>
    implements $CentralSignInAuthorizeRequestCopyWith<$Res> {
  _$CentralSignInAuthorizeRequestCopyWithImpl(this._self, this._then);

  final CentralSignInAuthorizeRequest _self;
  final $Res Function(CentralSignInAuthorizeRequest) _then;

/// Create a copy of CentralSignInAuthorizeRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? clientId = null,Object? state = null,Object? codeChallenge = null,Object? codeChallengeMethod = null,}) {
  return _then(CentralSignInAuthorizeRequest(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,state: null == state ? _self.state : state // ignore: cast_nullable_to_non_nullable
as String,codeChallenge: null == codeChallenge ? _self.codeChallenge : codeChallenge // ignore: cast_nullable_to_non_nullable
as String,codeChallengeMethod: null == codeChallengeMethod ? _self.codeChallengeMethod : codeChallengeMethod // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [CentralSignInAuthorizeRequest].
extension CentralSignInAuthorizeRequestPatterns on CentralSignInAuthorizeRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _CentralSignInAuthorizeRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _CentralSignInAuthorizeRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _CentralSignInAuthorizeRequest value)  $default,){
final _that = this;
switch (_that) {
case _CentralSignInAuthorizeRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _CentralSignInAuthorizeRequest value)?  $default,){
final _that = this;
switch (_that) {
case _CentralSignInAuthorizeRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String clientId,  String state,  String codeChallenge,  String codeChallengeMethod)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _CentralSignInAuthorizeRequest() when $default != null:
return $default(_that.clientId,_that.state,_that.codeChallenge,_that.codeChallengeMethod);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String clientId,  String state,  String codeChallenge,  String codeChallengeMethod)  $default,) {final _that = this;
switch (_that) {
case _CentralSignInAuthorizeRequest():
return $default(_that.clientId,_that.state,_that.codeChallenge,_that.codeChallengeMethod);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String clientId,  String state,  String codeChallenge,  String codeChallengeMethod)?  $default,) {final _that = this;
switch (_that) {
case _CentralSignInAuthorizeRequest() when $default != null:
return $default(_that.clientId,_that.state,_that.codeChallenge,_that.codeChallengeMethod);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _CentralSignInAuthorizeRequest implements CentralSignInAuthorizeRequest {
  const _CentralSignInAuthorizeRequest({required this.clientId, required this.state, required this.codeChallenge, required this.codeChallengeMethod});
  factory _CentralSignInAuthorizeRequest.fromJson(Map<String, dynamic> json) => _$CentralSignInAuthorizeRequestFromJson(json);

/// alias:<id>, from the request
@override final  String clientId;
@override final  String state;
@override final  String codeChallenge;
/// S256
@override final  String codeChallengeMethod;

/// Create a copy of CentralSignInAuthorizeRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$CentralSignInAuthorizeRequestCopyWith<_CentralSignInAuthorizeRequest> get copyWith => __$CentralSignInAuthorizeRequestCopyWithImpl<_CentralSignInAuthorizeRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$CentralSignInAuthorizeRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _CentralSignInAuthorizeRequest&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.state, state) || other.state == state)&&(identical(other.codeChallenge, codeChallenge) || other.codeChallenge == codeChallenge)&&(identical(other.codeChallengeMethod, codeChallengeMethod) || other.codeChallengeMethod == codeChallengeMethod));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,clientId,state,codeChallenge,codeChallengeMethod);
}

@override
String toString() {
    return 'CentralSignInAuthorizeRequest(clientId: $clientId, state: $state, codeChallenge: $codeChallenge, codeChallengeMethod: $codeChallengeMethod)';
}


}

/// @nodoc
abstract mixin class _$CentralSignInAuthorizeRequestCopyWith<$Res> implements $CentralSignInAuthorizeRequestCopyWith<$Res> {
  factory _$CentralSignInAuthorizeRequestCopyWith(_CentralSignInAuthorizeRequest value, $Res Function(_CentralSignInAuthorizeRequest) _then) = __$CentralSignInAuthorizeRequestCopyWithImpl;
@override @useResult
$Res call({
 String clientId, String state, String codeChallenge, String codeChallengeMethod
});




}
/// @nodoc
class __$CentralSignInAuthorizeRequestCopyWithImpl<$Res>
    implements _$CentralSignInAuthorizeRequestCopyWith<$Res> {
  __$CentralSignInAuthorizeRequestCopyWithImpl(this._self, this._then);

  final _CentralSignInAuthorizeRequest _self;
  final $Res Function(_CentralSignInAuthorizeRequest) _then;

/// Create a copy of CentralSignInAuthorizeRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? clientId = null,Object? state = null,Object? codeChallenge = null,Object? codeChallengeMethod = null,}) {
  return _then(_CentralSignInAuthorizeRequest(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,state: null == state ? _self.state : state // ignore: cast_nullable_to_non_nullable
as String,codeChallenge: null == codeChallenge ? _self.codeChallenge : codeChallenge // ignore: cast_nullable_to_non_nullable
as String,codeChallengeMethod: null == codeChallengeMethod ? _self.codeChallengeMethod : codeChallengeMethod // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
