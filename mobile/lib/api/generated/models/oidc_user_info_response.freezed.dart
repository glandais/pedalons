// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'oidc_user_info_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$OidcUserInfoResponse {

/// The person's id: the sub of the id_token
 String get sub;/// Display name; with the profile scope only
 String? get name;/// E-mail address; with the email scope only
 String? get email;/// Whether the e-mail address was verified; with the email scope only
@JsonKey(name: 'email_verified') bool? get emailVerified;/// Absolute URL of the avatar; with the profile scope, absent without an avatar
 String? get picture;/// BCP-47 language tag; with the profile scope, absent when not chosen
 String? get locale;/// IANA time zone; with the profile scope, absent when not chosen
 String? get zoneinfo;
/// Create a copy of OidcUserInfoResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$OidcUserInfoResponseCopyWith<OidcUserInfoResponse> get copyWith => _$OidcUserInfoResponseCopyWithImpl<OidcUserInfoResponse>(this as OidcUserInfoResponse, _$identity);

  /// Serializes this OidcUserInfoResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as OidcUserInfoResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is OidcUserInfoResponse&&(identical(other.sub, _this.sub) || other.sub == _this.sub)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.email, _this.email) || other.email == _this.email)&&(identical(other.emailVerified, _this.emailVerified) || other.emailVerified == _this.emailVerified)&&(identical(other.picture, _this.picture) || other.picture == _this.picture)&&(identical(other.locale, _this.locale) || other.locale == _this.locale)&&(identical(other.zoneinfo, _this.zoneinfo) || other.zoneinfo == _this.zoneinfo));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as OidcUserInfoResponse;
  return Object.hash(runtimeType,_this.sub,_this.name,_this.email,_this.emailVerified,_this.picture,_this.locale,_this.zoneinfo);
}

@override
String toString() {
  final _this = this as OidcUserInfoResponse;
  return 'OidcUserInfoResponse(sub: ${_this.sub}, name: ${_this.name}, email: ${_this.email}, emailVerified: ${_this.emailVerified}, picture: ${_this.picture}, locale: ${_this.locale}, zoneinfo: ${_this.zoneinfo})';
}


}

/// @nodoc
abstract mixin class $OidcUserInfoResponseCopyWith<$Res>  {
  factory $OidcUserInfoResponseCopyWith(OidcUserInfoResponse value, $Res Function(OidcUserInfoResponse) _then) = _$OidcUserInfoResponseCopyWithImpl;
@useResult
$Res call({
 String sub, String? name, String? email,@JsonKey(name: 'email_verified') bool? emailVerified, String? picture, String? locale, String? zoneinfo
});




}
/// @nodoc
class _$OidcUserInfoResponseCopyWithImpl<$Res>
    implements $OidcUserInfoResponseCopyWith<$Res> {
  _$OidcUserInfoResponseCopyWithImpl(this._self, this._then);

  final OidcUserInfoResponse _self;
  final $Res Function(OidcUserInfoResponse) _then;

/// Create a copy of OidcUserInfoResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? sub = null,Object? name = freezed,Object? email = freezed,Object? emailVerified = freezed,Object? picture = freezed,Object? locale = freezed,Object? zoneinfo = freezed,}) {
  return _then(OidcUserInfoResponse(
sub: null == sub ? _self.sub : sub // ignore: cast_nullable_to_non_nullable
as String,name: freezed == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String?,email: freezed == email ? _self.email : email // ignore: cast_nullable_to_non_nullable
as String?,emailVerified: freezed == emailVerified ? _self.emailVerified : emailVerified // ignore: cast_nullable_to_non_nullable
as bool?,picture: freezed == picture ? _self.picture : picture // ignore: cast_nullable_to_non_nullable
as String?,locale: freezed == locale ? _self.locale : locale // ignore: cast_nullable_to_non_nullable
as String?,zoneinfo: freezed == zoneinfo ? _self.zoneinfo : zoneinfo // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [OidcUserInfoResponse].
extension OidcUserInfoResponsePatterns on OidcUserInfoResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _OidcUserInfoResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _OidcUserInfoResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _OidcUserInfoResponse value)  $default,){
final _that = this;
switch (_that) {
case _OidcUserInfoResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _OidcUserInfoResponse value)?  $default,){
final _that = this;
switch (_that) {
case _OidcUserInfoResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String sub,  String? name,  String? email, @JsonKey(name: 'email_verified')  bool? emailVerified,  String? picture,  String? locale,  String? zoneinfo)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _OidcUserInfoResponse() when $default != null:
return $default(_that.sub,_that.name,_that.email,_that.emailVerified,_that.picture,_that.locale,_that.zoneinfo);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String sub,  String? name,  String? email, @JsonKey(name: 'email_verified')  bool? emailVerified,  String? picture,  String? locale,  String? zoneinfo)  $default,) {final _that = this;
switch (_that) {
case _OidcUserInfoResponse():
return $default(_that.sub,_that.name,_that.email,_that.emailVerified,_that.picture,_that.locale,_that.zoneinfo);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String sub,  String? name,  String? email, @JsonKey(name: 'email_verified')  bool? emailVerified,  String? picture,  String? locale,  String? zoneinfo)?  $default,) {final _that = this;
switch (_that) {
case _OidcUserInfoResponse() when $default != null:
return $default(_that.sub,_that.name,_that.email,_that.emailVerified,_that.picture,_that.locale,_that.zoneinfo);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _OidcUserInfoResponse implements OidcUserInfoResponse {
  const _OidcUserInfoResponse({required this.sub, this.name, this.email, @JsonKey(name: 'email_verified') this.emailVerified, this.picture, this.locale, this.zoneinfo});
  factory _OidcUserInfoResponse.fromJson(Map<String, dynamic> json) => _$OidcUserInfoResponseFromJson(json);

/// The person's id: the sub of the id_token
@override final  String sub;
/// Display name; with the profile scope only
@override final  String? name;
/// E-mail address; with the email scope only
@override final  String? email;
/// Whether the e-mail address was verified; with the email scope only
@override@JsonKey(name: 'email_verified') final  bool? emailVerified;
/// Absolute URL of the avatar; with the profile scope, absent without an avatar
@override final  String? picture;
/// BCP-47 language tag; with the profile scope, absent when not chosen
@override final  String? locale;
/// IANA time zone; with the profile scope, absent when not chosen
@override final  String? zoneinfo;

/// Create a copy of OidcUserInfoResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$OidcUserInfoResponseCopyWith<_OidcUserInfoResponse> get copyWith => __$OidcUserInfoResponseCopyWithImpl<_OidcUserInfoResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$OidcUserInfoResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _OidcUserInfoResponse&&(identical(other.sub, sub) || other.sub == sub)&&(identical(other.name, name) || other.name == name)&&(identical(other.email, email) || other.email == email)&&(identical(other.emailVerified, emailVerified) || other.emailVerified == emailVerified)&&(identical(other.picture, picture) || other.picture == picture)&&(identical(other.locale, locale) || other.locale == locale)&&(identical(other.zoneinfo, zoneinfo) || other.zoneinfo == zoneinfo));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,sub,name,email,emailVerified,picture,locale,zoneinfo);
}

@override
String toString() {
    return 'OidcUserInfoResponse(sub: $sub, name: $name, email: $email, emailVerified: $emailVerified, picture: $picture, locale: $locale, zoneinfo: $zoneinfo)';
}


}

/// @nodoc
abstract mixin class _$OidcUserInfoResponseCopyWith<$Res> implements $OidcUserInfoResponseCopyWith<$Res> {
  factory _$OidcUserInfoResponseCopyWith(_OidcUserInfoResponse value, $Res Function(_OidcUserInfoResponse) _then) = __$OidcUserInfoResponseCopyWithImpl;
@override @useResult
$Res call({
 String sub, String? name, String? email,@JsonKey(name: 'email_verified') bool? emailVerified, String? picture, String? locale, String? zoneinfo
});




}
/// @nodoc
class __$OidcUserInfoResponseCopyWithImpl<$Res>
    implements _$OidcUserInfoResponseCopyWith<$Res> {
  __$OidcUserInfoResponseCopyWithImpl(this._self, this._then);

  final _OidcUserInfoResponse _self;
  final $Res Function(_OidcUserInfoResponse) _then;

/// Create a copy of OidcUserInfoResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? sub = null,Object? name = freezed,Object? email = freezed,Object? emailVerified = freezed,Object? picture = freezed,Object? locale = freezed,Object? zoneinfo = freezed,}) {
  return _then(_OidcUserInfoResponse(
sub: null == sub ? _self.sub : sub // ignore: cast_nullable_to_non_nullable
as String,name: freezed == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String?,email: freezed == email ? _self.email : email // ignore: cast_nullable_to_non_nullable
as String?,emailVerified: freezed == emailVerified ? _self.emailVerified : emailVerified // ignore: cast_nullable_to_non_nullable
as bool?,picture: freezed == picture ? _self.picture : picture // ignore: cast_nullable_to_non_nullable
as String?,locale: freezed == locale ? _self.locale : locale // ignore: cast_nullable_to_non_nullable
as String?,zoneinfo: freezed == zoneinfo ? _self.zoneinfo : zoneinfo // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
