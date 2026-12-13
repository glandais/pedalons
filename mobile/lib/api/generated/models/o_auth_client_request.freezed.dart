// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'o_auth_client_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$OAuthClientRequest {

/// Shown on the consent screen; 60 characters at most
 String get name;/// Return addresses (redirect_uri), 1 to 5: https, http://127.0.0.1 or http://[::1] (any port at authorization), or a private scheme named after a reversed domain. Compared exactly at authorization.
 List<String> get redirectUris;
/// Create a copy of OAuthClientRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$OAuthClientRequestCopyWith<OAuthClientRequest> get copyWith => _$OAuthClientRequestCopyWithImpl<OAuthClientRequest>(this as OAuthClientRequest, _$identity);

  /// Serializes this OAuthClientRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as OAuthClientRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is OAuthClientRequest&&(identical(other.name, _this.name) || other.name == _this.name)&&const DeepCollectionEquality().equals(other.redirectUris, _this.redirectUris));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as OAuthClientRequest;
  return Object.hash(runtimeType,_this.name,const DeepCollectionEquality().hash(_this.redirectUris));
}

@override
String toString() {
  final _this = this as OAuthClientRequest;
  return 'OAuthClientRequest(name: ${_this.name}, redirectUris: ${_this.redirectUris})';
}


}

/// @nodoc
abstract mixin class $OAuthClientRequestCopyWith<$Res>  {
  factory $OAuthClientRequestCopyWith(OAuthClientRequest value, $Res Function(OAuthClientRequest) _then) = _$OAuthClientRequestCopyWithImpl;
@useResult
$Res call({
 String name, List<String> redirectUris
});




}
/// @nodoc
class _$OAuthClientRequestCopyWithImpl<$Res>
    implements $OAuthClientRequestCopyWith<$Res> {
  _$OAuthClientRequestCopyWithImpl(this._self, this._then);

  final OAuthClientRequest _self;
  final $Res Function(OAuthClientRequest) _then;

/// Create a copy of OAuthClientRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? name = null,Object? redirectUris = null,}) {
  return _then(OAuthClientRequest(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,redirectUris: null == redirectUris ? _self.redirectUris : redirectUris // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}

}


/// Adds pattern-matching-related methods to [OAuthClientRequest].
extension OAuthClientRequestPatterns on OAuthClientRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _OAuthClientRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _OAuthClientRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _OAuthClientRequest value)  $default,){
final _that = this;
switch (_that) {
case _OAuthClientRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _OAuthClientRequest value)?  $default,){
final _that = this;
switch (_that) {
case _OAuthClientRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String name,  List<String> redirectUris)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _OAuthClientRequest() when $default != null:
return $default(_that.name,_that.redirectUris);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String name,  List<String> redirectUris)  $default,) {final _that = this;
switch (_that) {
case _OAuthClientRequest():
return $default(_that.name,_that.redirectUris);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String name,  List<String> redirectUris)?  $default,) {final _that = this;
switch (_that) {
case _OAuthClientRequest() when $default != null:
return $default(_that.name,_that.redirectUris);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _OAuthClientRequest implements OAuthClientRequest {
  const _OAuthClientRequest({required this.name, required  List<String> redirectUris}): _redirectUris = redirectUris;
  factory _OAuthClientRequest.fromJson(Map<String, dynamic> json) => _$OAuthClientRequestFromJson(json);

/// Shown on the consent screen; 60 characters at most
@override final  String name;
/// Return addresses (redirect_uri), 1 to 5: https, http://127.0.0.1 or http://[::1] (any port at authorization), or a private scheme named after a reversed domain. Compared exactly at authorization.
 final  List<String> _redirectUris;
/// Return addresses (redirect_uri), 1 to 5: https, http://127.0.0.1 or http://[::1] (any port at authorization), or a private scheme named after a reversed domain. Compared exactly at authorization.
@override List<String> get redirectUris {
  if (_redirectUris is EqualUnmodifiableListView) return _redirectUris;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_redirectUris);
}


/// Create a copy of OAuthClientRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$OAuthClientRequestCopyWith<_OAuthClientRequest> get copyWith => __$OAuthClientRequestCopyWithImpl<_OAuthClientRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$OAuthClientRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _OAuthClientRequest&&(identical(other.name, name) || other.name == name)&&const DeepCollectionEquality().equals(other.redirectUris, _redirectUris));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,name,const DeepCollectionEquality().hash(_redirectUris));
}

@override
String toString() {
    return 'OAuthClientRequest(name: $name, redirectUris: $redirectUris)';
}


}

/// @nodoc
abstract mixin class _$OAuthClientRequestCopyWith<$Res> implements $OAuthClientRequestCopyWith<$Res> {
  factory _$OAuthClientRequestCopyWith(_OAuthClientRequest value, $Res Function(_OAuthClientRequest) _then) = __$OAuthClientRequestCopyWithImpl;
@override @useResult
$Res call({
 String name, List<String> redirectUris
});




}
/// @nodoc
class __$OAuthClientRequestCopyWithImpl<$Res>
    implements _$OAuthClientRequestCopyWith<$Res> {
  __$OAuthClientRequestCopyWithImpl(this._self, this._then);

  final _OAuthClientRequest _self;
  final $Res Function(_OAuthClientRequest) _then;

/// Create a copy of OAuthClientRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? name = null,Object? redirectUris = null,}) {
  return _then(_OAuthClientRequest(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,redirectUris: null == redirectUris ? _self._redirectUris : redirectUris // ignore: cast_nullable_to_non_nullable
as List<String>,
  ));
}


}

// dart format on
