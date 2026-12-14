// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'central_continuation_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$CentralContinuationDto {

/// The team site's name
 String get siteName;/// Open it to sign the team site in
 String get url;
/// Create a copy of CentralContinuationDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$CentralContinuationDtoCopyWith<CentralContinuationDto> get copyWith => _$CentralContinuationDtoCopyWithImpl<CentralContinuationDto>(this as CentralContinuationDto, _$identity);

  /// Serializes this CentralContinuationDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as CentralContinuationDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is CentralContinuationDto&&(identical(other.siteName, _this.siteName) || other.siteName == _this.siteName)&&(identical(other.url, _this.url) || other.url == _this.url));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as CentralContinuationDto;
  return Object.hash(runtimeType,_this.siteName,_this.url);
}

@override
String toString() {
  final _this = this as CentralContinuationDto;
  return 'CentralContinuationDto(siteName: ${_this.siteName}, url: ${_this.url})';
}


}

/// @nodoc
abstract mixin class $CentralContinuationDtoCopyWith<$Res>  {
  factory $CentralContinuationDtoCopyWith(CentralContinuationDto value, $Res Function(CentralContinuationDto) _then) = _$CentralContinuationDtoCopyWithImpl;
@useResult
$Res call({
 String siteName, String url
});




}
/// @nodoc
class _$CentralContinuationDtoCopyWithImpl<$Res>
    implements $CentralContinuationDtoCopyWith<$Res> {
  _$CentralContinuationDtoCopyWithImpl(this._self, this._then);

  final CentralContinuationDto _self;
  final $Res Function(CentralContinuationDto) _then;

/// Create a copy of CentralContinuationDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? siteName = null,Object? url = null,}) {
  return _then(CentralContinuationDto(
siteName: null == siteName ? _self.siteName : siteName // ignore: cast_nullable_to_non_nullable
as String,url: null == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [CentralContinuationDto].
extension CentralContinuationDtoPatterns on CentralContinuationDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _CentralContinuationDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _CentralContinuationDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _CentralContinuationDto value)  $default,){
final _that = this;
switch (_that) {
case _CentralContinuationDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _CentralContinuationDto value)?  $default,){
final _that = this;
switch (_that) {
case _CentralContinuationDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String siteName,  String url)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _CentralContinuationDto() when $default != null:
return $default(_that.siteName,_that.url);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String siteName,  String url)  $default,) {final _that = this;
switch (_that) {
case _CentralContinuationDto():
return $default(_that.siteName,_that.url);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String siteName,  String url)?  $default,) {final _that = this;
switch (_that) {
case _CentralContinuationDto() when $default != null:
return $default(_that.siteName,_that.url);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _CentralContinuationDto implements CentralContinuationDto {
  const _CentralContinuationDto({required this.siteName, required this.url});
  factory _CentralContinuationDto.fromJson(Map<String, dynamic> json) => _$CentralContinuationDtoFromJson(json);

/// The team site's name
@override final  String siteName;
/// Open it to sign the team site in
@override final  String url;

/// Create a copy of CentralContinuationDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$CentralContinuationDtoCopyWith<_CentralContinuationDto> get copyWith => __$CentralContinuationDtoCopyWithImpl<_CentralContinuationDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$CentralContinuationDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _CentralContinuationDto&&(identical(other.siteName, siteName) || other.siteName == siteName)&&(identical(other.url, url) || other.url == url));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,siteName,url);
}

@override
String toString() {
    return 'CentralContinuationDto(siteName: $siteName, url: $url)';
}


}

/// @nodoc
abstract mixin class _$CentralContinuationDtoCopyWith<$Res> implements $CentralContinuationDtoCopyWith<$Res> {
  factory _$CentralContinuationDtoCopyWith(_CentralContinuationDto value, $Res Function(_CentralContinuationDto) _then) = __$CentralContinuationDtoCopyWithImpl;
@override @useResult
$Res call({
 String siteName, String url
});




}
/// @nodoc
class __$CentralContinuationDtoCopyWithImpl<$Res>
    implements _$CentralContinuationDtoCopyWith<$Res> {
  __$CentralContinuationDtoCopyWithImpl(this._self, this._then);

  final _CentralContinuationDto _self;
  final $Res Function(_CentralContinuationDto) _then;

/// Create a copy of CentralContinuationDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? siteName = null,Object? url = null,}) {
  return _then(_CentralContinuationDto(
siteName: null == siteName ? _self.siteName : siteName // ignore: cast_nullable_to_non_nullable
as String,url: null == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
