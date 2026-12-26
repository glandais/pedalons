// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'join_request_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$JoinRequestDto {

/// PENDING or DECLINED
 String get status;/// When the request was sent
 String get createdAt;/// When the person may ask again, for DECLINED only
 String? get retryAt;
/// Create a copy of JoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$JoinRequestDtoCopyWith<JoinRequestDto> get copyWith => _$JoinRequestDtoCopyWithImpl<JoinRequestDto>(this as JoinRequestDto, _$identity);

  /// Serializes this JoinRequestDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as JoinRequestDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is JoinRequestDto&&(identical(other.status, _this.status) || other.status == _this.status)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.retryAt, _this.retryAt) || other.retryAt == _this.retryAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as JoinRequestDto;
  return Object.hash(runtimeType,_this.status,_this.createdAt,_this.retryAt);
}

@override
String toString() {
  final _this = this as JoinRequestDto;
  return 'JoinRequestDto(status: ${_this.status}, createdAt: ${_this.createdAt}, retryAt: ${_this.retryAt})';
}


}

/// @nodoc
abstract mixin class $JoinRequestDtoCopyWith<$Res>  {
  factory $JoinRequestDtoCopyWith(JoinRequestDto value, $Res Function(JoinRequestDto) _then) = _$JoinRequestDtoCopyWithImpl;
@useResult
$Res call({
 String status, String createdAt, String? retryAt
});




}
/// @nodoc
class _$JoinRequestDtoCopyWithImpl<$Res>
    implements $JoinRequestDtoCopyWith<$Res> {
  _$JoinRequestDtoCopyWithImpl(this._self, this._then);

  final JoinRequestDto _self;
  final $Res Function(JoinRequestDto) _then;

/// Create a copy of JoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? status = null,Object? createdAt = null,Object? retryAt = freezed,}) {
  return _then(JoinRequestDto(
status: null == status ? _self.status : status // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,retryAt: freezed == retryAt ? _self.retryAt : retryAt // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [JoinRequestDto].
extension JoinRequestDtoPatterns on JoinRequestDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _JoinRequestDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _JoinRequestDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _JoinRequestDto value)  $default,){
final _that = this;
switch (_that) {
case _JoinRequestDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _JoinRequestDto value)?  $default,){
final _that = this;
switch (_that) {
case _JoinRequestDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String status,  String createdAt,  String? retryAt)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _JoinRequestDto() when $default != null:
return $default(_that.status,_that.createdAt,_that.retryAt);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String status,  String createdAt,  String? retryAt)  $default,) {final _that = this;
switch (_that) {
case _JoinRequestDto():
return $default(_that.status,_that.createdAt,_that.retryAt);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String status,  String createdAt,  String? retryAt)?  $default,) {final _that = this;
switch (_that) {
case _JoinRequestDto() when $default != null:
return $default(_that.status,_that.createdAt,_that.retryAt);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _JoinRequestDto implements JoinRequestDto {
  const _JoinRequestDto({required this.status, required this.createdAt, this.retryAt});
  factory _JoinRequestDto.fromJson(Map<String, dynamic> json) => _$JoinRequestDtoFromJson(json);

/// PENDING or DECLINED
@override final  String status;
/// When the request was sent
@override final  String createdAt;
/// When the person may ask again, for DECLINED only
@override final  String? retryAt;

/// Create a copy of JoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$JoinRequestDtoCopyWith<_JoinRequestDto> get copyWith => __$JoinRequestDtoCopyWithImpl<_JoinRequestDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$JoinRequestDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _JoinRequestDto&&(identical(other.status, status) || other.status == status)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.retryAt, retryAt) || other.retryAt == retryAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,status,createdAt,retryAt);
}

@override
String toString() {
    return 'JoinRequestDto(status: $status, createdAt: $createdAt, retryAt: $retryAt)';
}


}

/// @nodoc
abstract mixin class _$JoinRequestDtoCopyWith<$Res> implements $JoinRequestDtoCopyWith<$Res> {
  factory _$JoinRequestDtoCopyWith(_JoinRequestDto value, $Res Function(_JoinRequestDto) _then) = __$JoinRequestDtoCopyWithImpl;
@override @useResult
$Res call({
 String status, String createdAt, String? retryAt
});




}
/// @nodoc
class __$JoinRequestDtoCopyWithImpl<$Res>
    implements _$JoinRequestDtoCopyWith<$Res> {
  __$JoinRequestDtoCopyWithImpl(this._self, this._then);

  final _JoinRequestDto _self;
  final $Res Function(_JoinRequestDto) _then;

/// Create a copy of JoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? status = null,Object? createdAt = null,Object? retryAt = freezed,}) {
  return _then(_JoinRequestDto(
status: null == status ? _self.status : status // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,retryAt: freezed == retryAt ? _self.retryAt : retryAt // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
