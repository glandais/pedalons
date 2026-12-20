// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'admin_unregistered_o_auth_client_revoke_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AdminUnregisteredOAuthClientRevokeRequest {

/// Domain ID (TSID)
 String get domainId;/// The client_id, which holds a colon
 String get clientId;
/// Create a copy of AdminUnregisteredOAuthClientRevokeRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AdminUnregisteredOAuthClientRevokeRequestCopyWith<AdminUnregisteredOAuthClientRevokeRequest> get copyWith => _$AdminUnregisteredOAuthClientRevokeRequestCopyWithImpl<AdminUnregisteredOAuthClientRevokeRequest>(this as AdminUnregisteredOAuthClientRevokeRequest, _$identity);

  /// Serializes this AdminUnregisteredOAuthClientRevokeRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AdminUnregisteredOAuthClientRevokeRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AdminUnregisteredOAuthClientRevokeRequest&&(identical(other.domainId, _this.domainId) || other.domainId == _this.domainId)&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AdminUnregisteredOAuthClientRevokeRequest;
  return Object.hash(runtimeType,_this.domainId,_this.clientId);
}

@override
String toString() {
  final _this = this as AdminUnregisteredOAuthClientRevokeRequest;
  return 'AdminUnregisteredOAuthClientRevokeRequest(domainId: ${_this.domainId}, clientId: ${_this.clientId})';
}


}

/// @nodoc
abstract mixin class $AdminUnregisteredOAuthClientRevokeRequestCopyWith<$Res>  {
  factory $AdminUnregisteredOAuthClientRevokeRequestCopyWith(AdminUnregisteredOAuthClientRevokeRequest value, $Res Function(AdminUnregisteredOAuthClientRevokeRequest) _then) = _$AdminUnregisteredOAuthClientRevokeRequestCopyWithImpl;
@useResult
$Res call({
 String domainId, String clientId
});




}
/// @nodoc
class _$AdminUnregisteredOAuthClientRevokeRequestCopyWithImpl<$Res>
    implements $AdminUnregisteredOAuthClientRevokeRequestCopyWith<$Res> {
  _$AdminUnregisteredOAuthClientRevokeRequestCopyWithImpl(this._self, this._then);

  final AdminUnregisteredOAuthClientRevokeRequest _self;
  final $Res Function(AdminUnregisteredOAuthClientRevokeRequest) _then;

/// Create a copy of AdminUnregisteredOAuthClientRevokeRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? domainId = null,Object? clientId = null,}) {
  return _then(AdminUnregisteredOAuthClientRevokeRequest(
domainId: null == domainId ? _self.domainId : domainId // ignore: cast_nullable_to_non_nullable
as String,clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [AdminUnregisteredOAuthClientRevokeRequest].
extension AdminUnregisteredOAuthClientRevokeRequestPatterns on AdminUnregisteredOAuthClientRevokeRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AdminUnregisteredOAuthClientRevokeRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientRevokeRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AdminUnregisteredOAuthClientRevokeRequest value)  $default,){
final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientRevokeRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AdminUnregisteredOAuthClientRevokeRequest value)?  $default,){
final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientRevokeRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String domainId,  String clientId)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientRevokeRequest() when $default != null:
return $default(_that.domainId,_that.clientId);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String domainId,  String clientId)  $default,) {final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientRevokeRequest():
return $default(_that.domainId,_that.clientId);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String domainId,  String clientId)?  $default,) {final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientRevokeRequest() when $default != null:
return $default(_that.domainId,_that.clientId);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AdminUnregisteredOAuthClientRevokeRequest implements AdminUnregisteredOAuthClientRevokeRequest {
  const _AdminUnregisteredOAuthClientRevokeRequest({required this.domainId, required this.clientId});
  factory _AdminUnregisteredOAuthClientRevokeRequest.fromJson(Map<String, dynamic> json) => _$AdminUnregisteredOAuthClientRevokeRequestFromJson(json);

/// Domain ID (TSID)
@override final  String domainId;
/// The client_id, which holds a colon
@override final  String clientId;

/// Create a copy of AdminUnregisteredOAuthClientRevokeRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AdminUnregisteredOAuthClientRevokeRequestCopyWith<_AdminUnregisteredOAuthClientRevokeRequest> get copyWith => __$AdminUnregisteredOAuthClientRevokeRequestCopyWithImpl<_AdminUnregisteredOAuthClientRevokeRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AdminUnregisteredOAuthClientRevokeRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AdminUnregisteredOAuthClientRevokeRequest&&(identical(other.domainId, domainId) || other.domainId == domainId)&&(identical(other.clientId, clientId) || other.clientId == clientId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,domainId,clientId);
}

@override
String toString() {
    return 'AdminUnregisteredOAuthClientRevokeRequest(domainId: $domainId, clientId: $clientId)';
}


}

/// @nodoc
abstract mixin class _$AdminUnregisteredOAuthClientRevokeRequestCopyWith<$Res> implements $AdminUnregisteredOAuthClientRevokeRequestCopyWith<$Res> {
  factory _$AdminUnregisteredOAuthClientRevokeRequestCopyWith(_AdminUnregisteredOAuthClientRevokeRequest value, $Res Function(_AdminUnregisteredOAuthClientRevokeRequest) _then) = __$AdminUnregisteredOAuthClientRevokeRequestCopyWithImpl;
@override @useResult
$Res call({
 String domainId, String clientId
});




}
/// @nodoc
class __$AdminUnregisteredOAuthClientRevokeRequestCopyWithImpl<$Res>
    implements _$AdminUnregisteredOAuthClientRevokeRequestCopyWith<$Res> {
  __$AdminUnregisteredOAuthClientRevokeRequestCopyWithImpl(this._self, this._then);

  final _AdminUnregisteredOAuthClientRevokeRequest _self;
  final $Res Function(_AdminUnregisteredOAuthClientRevokeRequest) _then;

/// Create a copy of AdminUnregisteredOAuthClientRevokeRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? domainId = null,Object? clientId = null,}) {
  return _then(_AdminUnregisteredOAuthClientRevokeRequest(
domainId: null == domainId ? _self.domainId : domainId // ignore: cast_nullable_to_non_nullable
as String,clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
