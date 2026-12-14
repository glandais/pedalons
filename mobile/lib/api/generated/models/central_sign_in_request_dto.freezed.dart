// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'central_sign_in_request_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$CentralSignInRequestDto {

/// The team site's name, as the platform registered it
 String get siteName;/// The team site's host, where the browser goes back
 String get siteHost;/// Where « Annuler » sends the browser: the team site, signed out
 String get cancelUri;
/// Create a copy of CentralSignInRequestDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$CentralSignInRequestDtoCopyWith<CentralSignInRequestDto> get copyWith => _$CentralSignInRequestDtoCopyWithImpl<CentralSignInRequestDto>(this as CentralSignInRequestDto, _$identity);

  /// Serializes this CentralSignInRequestDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as CentralSignInRequestDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is CentralSignInRequestDto&&(identical(other.siteName, _this.siteName) || other.siteName == _this.siteName)&&(identical(other.siteHost, _this.siteHost) || other.siteHost == _this.siteHost)&&(identical(other.cancelUri, _this.cancelUri) || other.cancelUri == _this.cancelUri));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as CentralSignInRequestDto;
  return Object.hash(runtimeType,_this.siteName,_this.siteHost,_this.cancelUri);
}

@override
String toString() {
  final _this = this as CentralSignInRequestDto;
  return 'CentralSignInRequestDto(siteName: ${_this.siteName}, siteHost: ${_this.siteHost}, cancelUri: ${_this.cancelUri})';
}


}

/// @nodoc
abstract mixin class $CentralSignInRequestDtoCopyWith<$Res>  {
  factory $CentralSignInRequestDtoCopyWith(CentralSignInRequestDto value, $Res Function(CentralSignInRequestDto) _then) = _$CentralSignInRequestDtoCopyWithImpl;
@useResult
$Res call({
 String siteName, String siteHost, String cancelUri
});




}
/// @nodoc
class _$CentralSignInRequestDtoCopyWithImpl<$Res>
    implements $CentralSignInRequestDtoCopyWith<$Res> {
  _$CentralSignInRequestDtoCopyWithImpl(this._self, this._then);

  final CentralSignInRequestDto _self;
  final $Res Function(CentralSignInRequestDto) _then;

/// Create a copy of CentralSignInRequestDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? siteName = null,Object? siteHost = null,Object? cancelUri = null,}) {
  return _then(CentralSignInRequestDto(
siteName: null == siteName ? _self.siteName : siteName // ignore: cast_nullable_to_non_nullable
as String,siteHost: null == siteHost ? _self.siteHost : siteHost // ignore: cast_nullable_to_non_nullable
as String,cancelUri: null == cancelUri ? _self.cancelUri : cancelUri // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [CentralSignInRequestDto].
extension CentralSignInRequestDtoPatterns on CentralSignInRequestDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _CentralSignInRequestDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _CentralSignInRequestDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _CentralSignInRequestDto value)  $default,){
final _that = this;
switch (_that) {
case _CentralSignInRequestDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _CentralSignInRequestDto value)?  $default,){
final _that = this;
switch (_that) {
case _CentralSignInRequestDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String siteName,  String siteHost,  String cancelUri)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _CentralSignInRequestDto() when $default != null:
return $default(_that.siteName,_that.siteHost,_that.cancelUri);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String siteName,  String siteHost,  String cancelUri)  $default,) {final _that = this;
switch (_that) {
case _CentralSignInRequestDto():
return $default(_that.siteName,_that.siteHost,_that.cancelUri);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String siteName,  String siteHost,  String cancelUri)?  $default,) {final _that = this;
switch (_that) {
case _CentralSignInRequestDto() when $default != null:
return $default(_that.siteName,_that.siteHost,_that.cancelUri);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _CentralSignInRequestDto implements CentralSignInRequestDto {
  const _CentralSignInRequestDto({required this.siteName, required this.siteHost, required this.cancelUri});
  factory _CentralSignInRequestDto.fromJson(Map<String, dynamic> json) => _$CentralSignInRequestDtoFromJson(json);

/// The team site's name, as the platform registered it
@override final  String siteName;
/// The team site's host, where the browser goes back
@override final  String siteHost;
/// Where « Annuler » sends the browser: the team site, signed out
@override final  String cancelUri;

/// Create a copy of CentralSignInRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$CentralSignInRequestDtoCopyWith<_CentralSignInRequestDto> get copyWith => __$CentralSignInRequestDtoCopyWithImpl<_CentralSignInRequestDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$CentralSignInRequestDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _CentralSignInRequestDto&&(identical(other.siteName, siteName) || other.siteName == siteName)&&(identical(other.siteHost, siteHost) || other.siteHost == siteHost)&&(identical(other.cancelUri, cancelUri) || other.cancelUri == cancelUri));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,siteName,siteHost,cancelUri);
}

@override
String toString() {
    return 'CentralSignInRequestDto(siteName: $siteName, siteHost: $siteHost, cancelUri: $cancelUri)';
}


}

/// @nodoc
abstract mixin class _$CentralSignInRequestDtoCopyWith<$Res> implements $CentralSignInRequestDtoCopyWith<$Res> {
  factory _$CentralSignInRequestDtoCopyWith(_CentralSignInRequestDto value, $Res Function(_CentralSignInRequestDto) _then) = __$CentralSignInRequestDtoCopyWithImpl;
@override @useResult
$Res call({
 String siteName, String siteHost, String cancelUri
});




}
/// @nodoc
class __$CentralSignInRequestDtoCopyWithImpl<$Res>
    implements _$CentralSignInRequestDtoCopyWith<$Res> {
  __$CentralSignInRequestDtoCopyWithImpl(this._self, this._then);

  final _CentralSignInRequestDto _self;
  final $Res Function(_CentralSignInRequestDto) _then;

/// Create a copy of CentralSignInRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? siteName = null,Object? siteHost = null,Object? cancelUri = null,}) {
  return _then(_CentralSignInRequestDto(
siteName: null == siteName ? _self.siteName : siteName // ignore: cast_nullable_to_non_nullable
as String,siteHost: null == siteHost ? _self.siteHost : siteHost // ignore: cast_nullable_to_non_nullable
as String,cancelUri: null == cancelUri ? _self.cancelUri : cancelUri // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
