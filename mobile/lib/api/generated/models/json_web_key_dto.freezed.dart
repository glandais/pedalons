// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'json_web_key_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$JsonWebKeyDto {

/// Key type, always RSA
 String get kty;/// Use, always sig
 String get use;/// Algorithm, always RS256
 String get alg;/// Key id: the RFC 7638 thumbprint, the kid of the tokens it signed
 String get kid;/// RSA modulus, base64url
 String get n;/// RSA public exponent, base64url
 String get e;
/// Create a copy of JsonWebKeyDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$JsonWebKeyDtoCopyWith<JsonWebKeyDto> get copyWith => _$JsonWebKeyDtoCopyWithImpl<JsonWebKeyDto>(this as JsonWebKeyDto, _$identity);

  /// Serializes this JsonWebKeyDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as JsonWebKeyDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is JsonWebKeyDto&&(identical(other.kty, _this.kty) || other.kty == _this.kty)&&(identical(other.use, _this.use) || other.use == _this.use)&&(identical(other.alg, _this.alg) || other.alg == _this.alg)&&(identical(other.kid, _this.kid) || other.kid == _this.kid)&&(identical(other.n, _this.n) || other.n == _this.n)&&(identical(other.e, _this.e) || other.e == _this.e));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as JsonWebKeyDto;
  return Object.hash(runtimeType,_this.kty,_this.use,_this.alg,_this.kid,_this.n,_this.e);
}

@override
String toString() {
  final _this = this as JsonWebKeyDto;
  return 'JsonWebKeyDto(kty: ${_this.kty}, use: ${_this.use}, alg: ${_this.alg}, kid: ${_this.kid}, n: ${_this.n}, e: ${_this.e})';
}


}

/// @nodoc
abstract mixin class $JsonWebKeyDtoCopyWith<$Res>  {
  factory $JsonWebKeyDtoCopyWith(JsonWebKeyDto value, $Res Function(JsonWebKeyDto) _then) = _$JsonWebKeyDtoCopyWithImpl;
@useResult
$Res call({
 String kty, String use, String alg, String kid, String n, String e
});




}
/// @nodoc
class _$JsonWebKeyDtoCopyWithImpl<$Res>
    implements $JsonWebKeyDtoCopyWith<$Res> {
  _$JsonWebKeyDtoCopyWithImpl(this._self, this._then);

  final JsonWebKeyDto _self;
  final $Res Function(JsonWebKeyDto) _then;

/// Create a copy of JsonWebKeyDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? kty = null,Object? use = null,Object? alg = null,Object? kid = null,Object? n = null,Object? e = null,}) {
  return _then(JsonWebKeyDto(
kty: null == kty ? _self.kty : kty // ignore: cast_nullable_to_non_nullable
as String,use: null == use ? _self.use : use // ignore: cast_nullable_to_non_nullable
as String,alg: null == alg ? _self.alg : alg // ignore: cast_nullable_to_non_nullable
as String,kid: null == kid ? _self.kid : kid // ignore: cast_nullable_to_non_nullable
as String,n: null == n ? _self.n : n // ignore: cast_nullable_to_non_nullable
as String,e: null == e ? _self.e : e // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [JsonWebKeyDto].
extension JsonWebKeyDtoPatterns on JsonWebKeyDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _JsonWebKeyDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _JsonWebKeyDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _JsonWebKeyDto value)  $default,){
final _that = this;
switch (_that) {
case _JsonWebKeyDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _JsonWebKeyDto value)?  $default,){
final _that = this;
switch (_that) {
case _JsonWebKeyDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String kty,  String use,  String alg,  String kid,  String n,  String e)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _JsonWebKeyDto() when $default != null:
return $default(_that.kty,_that.use,_that.alg,_that.kid,_that.n,_that.e);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String kty,  String use,  String alg,  String kid,  String n,  String e)  $default,) {final _that = this;
switch (_that) {
case _JsonWebKeyDto():
return $default(_that.kty,_that.use,_that.alg,_that.kid,_that.n,_that.e);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String kty,  String use,  String alg,  String kid,  String n,  String e)?  $default,) {final _that = this;
switch (_that) {
case _JsonWebKeyDto() when $default != null:
return $default(_that.kty,_that.use,_that.alg,_that.kid,_that.n,_that.e);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _JsonWebKeyDto implements JsonWebKeyDto {
  const _JsonWebKeyDto({required this.kty, required this.use, required this.alg, required this.kid, required this.n, required this.e});
  factory _JsonWebKeyDto.fromJson(Map<String, dynamic> json) => _$JsonWebKeyDtoFromJson(json);

/// Key type, always RSA
@override final  String kty;
/// Use, always sig
@override final  String use;
/// Algorithm, always RS256
@override final  String alg;
/// Key id: the RFC 7638 thumbprint, the kid of the tokens it signed
@override final  String kid;
/// RSA modulus, base64url
@override final  String n;
/// RSA public exponent, base64url
@override final  String e;

/// Create a copy of JsonWebKeyDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$JsonWebKeyDtoCopyWith<_JsonWebKeyDto> get copyWith => __$JsonWebKeyDtoCopyWithImpl<_JsonWebKeyDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$JsonWebKeyDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _JsonWebKeyDto&&(identical(other.kty, kty) || other.kty == kty)&&(identical(other.use, use) || other.use == use)&&(identical(other.alg, alg) || other.alg == alg)&&(identical(other.kid, kid) || other.kid == kid)&&(identical(other.n, n) || other.n == n)&&(identical(other.e, e) || other.e == e));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,kty,use,alg,kid,n,e);
}

@override
String toString() {
    return 'JsonWebKeyDto(kty: $kty, use: $use, alg: $alg, kid: $kid, n: $n, e: $e)';
}


}

/// @nodoc
abstract mixin class _$JsonWebKeyDtoCopyWith<$Res> implements $JsonWebKeyDtoCopyWith<$Res> {
  factory _$JsonWebKeyDtoCopyWith(_JsonWebKeyDto value, $Res Function(_JsonWebKeyDto) _then) = __$JsonWebKeyDtoCopyWithImpl;
@override @useResult
$Res call({
 String kty, String use, String alg, String kid, String n, String e
});




}
/// @nodoc
class __$JsonWebKeyDtoCopyWithImpl<$Res>
    implements _$JsonWebKeyDtoCopyWith<$Res> {
  __$JsonWebKeyDtoCopyWithImpl(this._self, this._then);

  final _JsonWebKeyDto _self;
  final $Res Function(_JsonWebKeyDto) _then;

/// Create a copy of JsonWebKeyDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? kty = null,Object? use = null,Object? alg = null,Object? kid = null,Object? n = null,Object? e = null,}) {
  return _then(_JsonWebKeyDto(
kty: null == kty ? _self.kty : kty // ignore: cast_nullable_to_non_nullable
as String,use: null == use ? _self.use : use // ignore: cast_nullable_to_non_nullable
as String,alg: null == alg ? _self.alg : alg // ignore: cast_nullable_to_non_nullable
as String,kid: null == kid ? _self.kid : kid // ignore: cast_nullable_to_non_nullable
as String,n: null == n ? _self.n : n // ignore: cast_nullable_to_non_nullable
as String,e: null == e ? _self.e : e // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
