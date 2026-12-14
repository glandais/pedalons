// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'central_sign_in_redirect_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$CentralSignInRedirectDto {

 String get redirectUri;
/// Create a copy of CentralSignInRedirectDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$CentralSignInRedirectDtoCopyWith<CentralSignInRedirectDto> get copyWith => _$CentralSignInRedirectDtoCopyWithImpl<CentralSignInRedirectDto>(this as CentralSignInRedirectDto, _$identity);

  /// Serializes this CentralSignInRedirectDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as CentralSignInRedirectDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is CentralSignInRedirectDto&&(identical(other.redirectUri, _this.redirectUri) || other.redirectUri == _this.redirectUri));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as CentralSignInRedirectDto;
  return Object.hash(runtimeType,_this.redirectUri);
}

@override
String toString() {
  final _this = this as CentralSignInRedirectDto;
  return 'CentralSignInRedirectDto(redirectUri: ${_this.redirectUri})';
}


}

/// @nodoc
abstract mixin class $CentralSignInRedirectDtoCopyWith<$Res>  {
  factory $CentralSignInRedirectDtoCopyWith(CentralSignInRedirectDto value, $Res Function(CentralSignInRedirectDto) _then) = _$CentralSignInRedirectDtoCopyWithImpl;
@useResult
$Res call({
 String redirectUri
});




}
/// @nodoc
class _$CentralSignInRedirectDtoCopyWithImpl<$Res>
    implements $CentralSignInRedirectDtoCopyWith<$Res> {
  _$CentralSignInRedirectDtoCopyWithImpl(this._self, this._then);

  final CentralSignInRedirectDto _self;
  final $Res Function(CentralSignInRedirectDto) _then;

/// Create a copy of CentralSignInRedirectDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? redirectUri = null,}) {
  return _then(CentralSignInRedirectDto(
redirectUri: null == redirectUri ? _self.redirectUri : redirectUri // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [CentralSignInRedirectDto].
extension CentralSignInRedirectDtoPatterns on CentralSignInRedirectDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _CentralSignInRedirectDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _CentralSignInRedirectDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _CentralSignInRedirectDto value)  $default,){
final _that = this;
switch (_that) {
case _CentralSignInRedirectDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _CentralSignInRedirectDto value)?  $default,){
final _that = this;
switch (_that) {
case _CentralSignInRedirectDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String redirectUri)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _CentralSignInRedirectDto() when $default != null:
return $default(_that.redirectUri);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String redirectUri)  $default,) {final _that = this;
switch (_that) {
case _CentralSignInRedirectDto():
return $default(_that.redirectUri);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String redirectUri)?  $default,) {final _that = this;
switch (_that) {
case _CentralSignInRedirectDto() when $default != null:
return $default(_that.redirectUri);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _CentralSignInRedirectDto implements CentralSignInRedirectDto {
  const _CentralSignInRedirectDto({required this.redirectUri});
  factory _CentralSignInRedirectDto.fromJson(Map<String, dynamic> json) => _$CentralSignInRedirectDtoFromJson(json);

@override final  String redirectUri;

/// Create a copy of CentralSignInRedirectDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$CentralSignInRedirectDtoCopyWith<_CentralSignInRedirectDto> get copyWith => __$CentralSignInRedirectDtoCopyWithImpl<_CentralSignInRedirectDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$CentralSignInRedirectDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _CentralSignInRedirectDto&&(identical(other.redirectUri, redirectUri) || other.redirectUri == redirectUri));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,redirectUri);
}

@override
String toString() {
    return 'CentralSignInRedirectDto(redirectUri: $redirectUri)';
}


}

/// @nodoc
abstract mixin class _$CentralSignInRedirectDtoCopyWith<$Res> implements $CentralSignInRedirectDtoCopyWith<$Res> {
  factory _$CentralSignInRedirectDtoCopyWith(_CentralSignInRedirectDto value, $Res Function(_CentralSignInRedirectDto) _then) = __$CentralSignInRedirectDtoCopyWithImpl;
@override @useResult
$Res call({
 String redirectUri
});




}
/// @nodoc
class __$CentralSignInRedirectDtoCopyWithImpl<$Res>
    implements _$CentralSignInRedirectDtoCopyWith<$Res> {
  __$CentralSignInRedirectDtoCopyWithImpl(this._self, this._then);

  final _CentralSignInRedirectDto _self;
  final $Res Function(_CentralSignInRedirectDto) _then;

/// Create a copy of CentralSignInRedirectDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? redirectUri = null,}) {
  return _then(_CentralSignInRedirectDto(
redirectUri: null == redirectUri ? _self.redirectUri : redirectUri // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
